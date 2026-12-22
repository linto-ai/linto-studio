const randomstring = require("randomstring")
const ms = require("ms")

const debug = require("debug")(
  "linto:components:WebServer:routecontrollers:users:users",
)
const logger = require(`${process.cwd()}/lib/logger/logger`)
const model = require(`${process.cwd()}/lib/mongodb/models`)

const TokenGenerator = require(
  `${process.cwd()}/components/WebServer/config/passport/token/generator`,
)

const userUtility = require(
  `${process.cwd()}/components/WebServer/controllers/user/utility`,
)

const ROLE = require(`${process.cwd()}/lib/dao/users/platformRole`)
const Mailing = require(`${process.cwd()}/lib/mailer/mailing`)
const validator = require(`${process.cwd()}/lib/dao/schema/validator`)

const {
  storeFile,
  defaultPicture,
  deleteFile,
  getStorageFolder,
  STORE_TYPE,
} = require(`${process.cwd()}/components/WebServer/controllers/files/store`)

const { OrganizationConflict } = require(
  `${process.cwd()}/components/WebServer/error/exception/organization`,
)

const {
  UserConflict,
  UserError,
  UserForbidden,
  UserNotFound,
  UserUnsupportedMediaType,
  GenerateMagicLinkError,
} = require(`${process.cwd()}/components/WebServer/error/exception/users`)

const { NodemailerError } = require(
  `${process.cwd()}/components/WebServer/error/exception/nodemailer`,
)

const { populateUserToOrganization } = require(
  `${process.cwd()}/components/WebServer/controllers/organization/utility`,
)
const { requireParam } = require(`${process.cwd()}/lib/utility/requireParam`)
const platformAccess = require(
  `${process.cwd()}/components/WebServer/middlewares/access/platform`,
)
const { reachableUserIds } = require(
  `${process.cwd()}/components/WebServer/controllers/user/discoverability`,
)

const triggers = require(
  `${process.cwd()}/components/WebServer/controllers/speakerIdentification/triggers`,
)
const {
  activePendingEmail,
  pendingEmailFor,
  requestEmailChange,
  sendVerificationLink,
} = require(
  `${process.cwd()}/components/WebServer/controllers/user/emailVerification`,
)

async function createUser(req, res, next) {
  try {
    if (process.env.DISABLE_USER_CREATION === "true")
      throw new UserError("User creation is disabled")

    const user = req.body
    let organizationName = req.body.organizationName

    if (!user.email || !user.firstname || !user.lastname || !user.password)
      throw new UserUnsupportedMediaType()

    if (req.files && Object.keys(req.files).length !== 0 && req.files.file)
      user.img = await storeFile(req.files.file, STORE_TYPE.PICTURE)
    else user.img = defaultPicture()

    if (!organizationName) organizationName = user.email

    if ((await model.users.getByEmail(user.email)).length !== 0)
      throw new UserConflict()
    if ((await model.organizations.getByName(organizationName)).length !== 0)
      throw new OrganizationConflict()

    const createdUser = await model.users.createUser(user)
    if (createdUser.insertedCount !== 1) throw new UserError()

    if (process.env.DISABLE_DEFAULT_ORGANIZATION_CREATION !== "true") {
      const createdOrganization = await model.organizations.createDefault(
        createdUser.insertedId.toString(),
        organizationName,
      )
      if (createdOrganization.insertedCount !== 1) {
        model.users.delete(createdUser.insertedId.toString())
        throw new UserError()
      }
    }

    let myCreatedUser = await model.users.getById(
      createdUser.insertedId.toString(),
      true,
    )

    const mail_result = await Mailing.accountCreate(
      user.email,
      req,
      myCreatedUser[0].authLink.magicId,
    )
    if (!mail_result) throw new NodemailerError()

    populateUserToOrganization(myCreatedUser[0])

    const message = !process.env.SMTP_HOST
      ? "Account created."
      : "Account created. An email has been sent to you. Please open it and click on the link to validate your email address."

    const organizationCreationDisabled =
      process.env.DISABLE_DEFAULT_ORGANIZATION_CREATION === "true"

    res.status(201).send({ message, organizationCreationDisabled })
  } catch (err) {
    next(err)
  }
}

// Shorter searches would list the platform from a lone "@" or two letters
const SEARCH_MIN_LENGTH = 3

async function searchUser(req, res, next) {
  try {
    const raw = req.query.search
    const search = (typeof raw === "string" ? raw : "").trim().toLowerCase()
    if (search.length < SEARCH_MIN_LENGTH)
      throw new UserUnsupportedMediaType(
        `Search requires at least ${SEARCH_MIN_LENGTH} characters`,
      )

    const exactAddress = (user) => user.email?.toLowerCase() === search

    // Super administrators are not always flagged system administrators
    const [users, systemAdmin, superAdmin] = await Promise.all([
      model.users.listSearchableUsers(),
      platformAccess.isSystemAdministrator(req),
      platformAccess.isSuperAdmin(req),
    ])
    const backofficeAdmin = systemAdmin || superAdmin

    let userList = users.filter((user) => {
      const userField = [
        user.firstname,
        user.lastname,
        user.email,
        user.firstname + " " + user.lastname,
        user.lastname + " " + user.firstname,
      ]

      return userField.some((field) => field?.toLowerCase().includes(search))
    })

    // A private profile is listed only to a co-member or someone it shared
    // a conversation with, to whoever typed its full address, or in the
    // backoffice
    const hidden = (user) => user.private && !exactAddress(user)
    if (!backofficeAdmin && userList.some(hidden)) {
      const reachable = await reachableUserIds(req.payload.data.userId)
      userList = userList.filter(
        (user) => !hidden(user) || reachable.has(user._id.toString()),
      )
    }

    // The address is only echoed back to a caller who typed it in full,
    // the backoffice already lists every address
    if (!backofficeAdmin)
      userList = userList.map((user) => {
        if (exactAddress(user)) return user
        const { email, ...rest } = user
        return rest
      })

    if (userList.length === 0) res.status(204).send()
    else res.status(200).send(userList)
  } catch (err) {
    next(err)
  }
}

async function getUserById(req, res, next) {
  try {
    let user
    if (
      ROLE.hasPlatformRoleAccess(
        req.payload.data.role,
        ROLE.SUPER_ADMINISTRATOR,
      )
    ) {
      user = await model.users.getById(req.params.userId, true)
      const { salt, passwordHash, authLink, keyToken, ...cleanedUser } = user[0]
      user = [{ ...cleanedUser, pendingEmail: activePendingEmail(user[0]) }]
    } else {
      user = await model.users.getById(req.params.userId)
      if (user.length === 1 && !(await canSeeUserAddress(req))) {
        const { email, ...rest } = user[0]
        user = [rest]
      }
    }

    if (user && user.length !== 1) throw new UserNotFound()
    res.status(200).send({
      ...user[0],
    })
  } catch (err) {
    next(err)
  }
}

// Same rule as the search: the address goes only to its owner and to the
// backoffice, so knowing a user id is no way around the search
async function canSeeUserAddress(req) {
  if (req.params.userId === req.payload.data.userId) return true
  const [systemAdmin, superAdmin] = await Promise.all([
    platformAccess.isSystemAdministrator(req),
    platformAccess.isSuperAdmin(req),
  ])
  return systemAdmin || superAdmin
}

async function getPersonalInfo(req, res, next) {
  try {
    const user = await model.users.getPersonalInfo(req.payload.data.userId)
    if (user && user.length !== 1) throw new UserNotFound()

    res.status(200).send({
      ...user[0],
      pendingEmail: activePendingEmail(user[0]),
    })
  } catch (err) {
    next(err)
  }
}

async function updateUser(req, res, next) {
  try {
    if (
      !(
        req.body.email ||
        req.body.firstname ||
        req.body.lastname ||
        req.body.accountNotifications ||
        req.body.emailNotifications ||
        req.body.private !== undefined ||
        req.body.onboarded !== undefined ||
        req.body.password
      )
    )
      throw new UserUnsupportedMediaType()

    const userId = req.payload.data.userId
    const myUser = await model.users.getById(userId, true)
    if (myUser.length !== 1) throw new UserNotFound()
    let user = myUser[0]
    let pendingEmail = null

    if (req.body.email) {
      if (myUser[0].fromSso)
        throw new UserError("Cannot update email for an SSO user")

      const userMail = await model.users.getByEmail(req.body.email)

      if (
        userMail.length !== 0 &&
        userMail[0]._id.toString() !== user._id.toString()
      )
        throw new UserConflict("Email already used")

      if (user.email !== req.body.email) {
        if (process.env.SMTP_HOST) {
          pendingEmail = req.body.email
          user.pendingEmail = pendingEmailFor(pendingEmail)
        } else {
          if (
            !user.verifiedEmail.includes(user.email) &&
            user.emailIsVerified
          ) {
            user.verifiedEmail.push(user.email)
          }
          user.email = req.body.email
          user.emailIsVerified = false
        }
      } else if (user.pendingEmail) {
        // The link sent to the abandoned address must not open the account
        if (user.authLink?.email === user.pendingEmail.address) {
          user.authLink = { magicId: null, validityDate: null }
        }
        user.pendingEmail = null
      }
    }
    if (req.body.firstname) user.firstname = req.body.firstname
    if (req.body.lastname) user.lastname = req.body.lastname
    if (req.body.private !== undefined) user.private = req.body.private
    if (req.body.onboarded !== undefined) user.onboarded = req.body.onboarded
    if (req.body.password) user.password = req.body.password

    if (req.body.accountNotifications) {
      for (let key of Object.keys(req.body.accountNotifications)) {
        user.accountNotifications[key] = req.body.accountNotifications[key]
      }
    }
    if (req.body.emailNotifications) {
      let emailNotifications = req.body.emailNotifications
      if (typeof emailNotifications !== "object")
        emailNotifications = JSON.parse(emailNotifications)
      if (validator(req.body.emailNotifications, "emailNotification")) {
        user.emailNotifications = emailNotifications
      }
    }

    const result = await model.users.update(user)
    if (result.matchedCount === 0) throw new UserError()

    if (pendingEmail) await sendVerificationLink(userId, pendingEmail, req)

    // Propagate the name change to the user's Qdrant points (fire-and-forget)
    if (req.body.firstname || req.body.lastname) {
      triggers.renameUserSpeaker(userId)
    }

    if (result.modifiedCount === 1)
      res.status(200).send({ message: "User updated" })
    else res.status(202).send()
  } catch (err) {
    next(err)
  }
}

async function updateUserPicture(req, res, next) {
  try {
    if (!req.files && Object.keys(req.files).length === 0 && !req.files.file)
      throw new UserUnsupportedMediaType()
    const payload = {
      _id: req.payload.data.userId,
      img: await storeFile(req.files.file, STORE_TYPE.PICTURE),
    }

    const user = await model.users.getById(req.payload.data.userId)
    if (user.length !== 1) throw new UserNotFound()

    const result = await model.users.update(payload)
    if (result.matchedCount === 0) throw new UserError()

    if (user[0].img !== defaultPicture())
      await deleteFile(`${getStorageFolder()}/${user[0].img}`)

    res.status(200).send({
      message: "User picture updated",
    })
  } catch (err) {
    next(err)
  }
}

async function logout(req, res, next) {
  try {
    if (!req.payload.data && !req.payload.data.tokenId)
      throw new UserUnsupportedMediaType()
    const result = await model.tokens.delete(req.payload.data.tokenId)
    if (result.matchedCount === 0) throw new UserError()

    res.status(200).send({ message: "User has been disconnected" })
  } catch (err) {
    next(err)
  }
}

async function recoveryAuth(req, res, next) {
  try {
    requireParam(req.body.email, UserUnsupportedMediaType)
    const user = await model.users.getByEmail(req.body.email, true)
    if (user.length !== 1) {
      if (user.length > 1)
        logger.warn(
          `Forgotten password request ignored, ${req.body.email} is shared by accounts ${user.map((u) => u._id).join(", ")}`,
        )
      else
        debug(
          `Forgotten password request for an unknown or invalid email address: ${req.body.email}`,
        )
      res.status(200).send({
        message: "An email with an authentication link has been sent to you.",
      })
    } else {
      const accountNotifications = user[0].accountNotifications ?? {}
      accountNotifications.updatePassword = true
      const updatedUser = await model.users.generateMagicLink({
        _id: user[0]._id,
        email: req.body.email,
        accountNotifications,
      })
      if (updatedUser.modifiedCount === 0) throw new GenerateMagicLinkError()

      const mail_result = await Mailing.resetPassword(
        req.body.email,
        req,
        updatedUser.data.magicId,
      )
      if (!mail_result)
        res.status(400).send({ message: "Error while sending email" })
      else
        res.status(200).send({
          message: "An email with an authentication link has been sent to you.",
        })
    }
  } catch (error) {
    next(error)
  }
}

async function resendVerificationEmail(req, res, next) {
  try {
    requireParam(req.body.email, UserUnsupportedMediaType)

    const successMessage = {
      message:
        "If this email exists and is not yet verified, a verification link has been sent.",
    }

    const user = await model.users.getByEmail(req.body.email, true)
    if (user.length !== 1 || user[0].emailIsVerified) {
      res.status(200).send(successMessage)
      return
    }

    // A mail failure stays silent here, the response must not reveal accounts
    try {
      await sendVerificationLink(user[0]._id, req.body.email, req)
    } catch (err) {
      if (!(err instanceof NodemailerError)) throw err
      debug(`Error sending verification email to ${req.body.email}`)
    }

    res.status(200).send(successMessage)
  } catch (error) {
    next(error)
  }
}

async function deleteUser(req, res, next) {
  try {
    const userId = req.payload.data.userId
    await userUtility.removeUserFromPlatform(userId)

    const result = await model.users.delete(userId)
    if (result.deletedCount !== 1) throw new UserError()

    res.status(200).send({ message: "User deleted" })
  } catch (err) {
    next(err)
  }
}
async function sendVerificationEmail(req, res, next) {
  try {
    const userId = req.payload.data.userId
    const user = await model.users.getById(userId, true)
    if (user.length !== 1) throw new UserNotFound()

    const pending = activePendingEmail(user[0])
    if (pending) await requestEmailChange(userId, pending, req)
    else await sendVerificationLink(userId, user[0].email, req)

    res.status(200).send({
      status: "success",
      message: "An email has been sent to you.",
    })
  } catch (error) {
    next(error)
  }
}

async function generateExtendedAuthToken(req, res, next) {
  try {
    const user = await model.users.getById(req.payload.data.userId, true)
    if (user.length !== 1) throw new UserNotFound()

    const token_salt = randomstring.generate(12)
    let token = await model.tokens.insert(user[0]._id, token_salt)

    let tokenData = {
      salt: token_salt,
      tokenId: token.insertedId,
      email: user[0].email,
      userId: user[0]._id,
      role: user[0].role,
    }

    const userToken = TokenGenerator(tokenData, {
      expires_in: process.env.EXTENDED_TOKEN_DAYS_TIME,
    })
    res.status(200).send(userToken)
  } catch (error) {
    next(error)
  }
}

const IMPERSONATION_TOKEN_EXPIRATION =
  process.env.IMPERSONATION_TOKEN_DAYS_TIME || "1h"

async function impersonateUser(req, res, next) {
  try {
    const adminId = req.payload.data.userId
    const target = await model.users.getById(req.params.userId, true)
    if (target.length !== 1) throw new UserNotFound()

    // no impersonation of an administrative account: bits are independent, check both
    if (
      ROLE.hasPlatformRoleAccess(target[0].role, ROLE.SYSTEM_ADMINISTRATOR) ||
      ROLE.hasPlatformRoleAccess(target[0].role, ROLE.SUPER_ADMINISTRATOR)
    )
      throw new UserForbidden()

    const token_salt = randomstring.generate(12)
    const token = await model.tokens.insert(
      target[0]._id,
      token_salt,
      ms(IMPERSONATION_TOKEN_EXPIRATION),
    )

    // impersonatedBy keeps the acting admin attributable for audit
    const tokenData = {
      salt: token_salt,
      tokenId: token.insertedId,
      email: target[0].email,
      userId: target[0]._id,
      role: target[0].role,
      impersonatedBy: adminId,
    }

    res.status(200).json(
      TokenGenerator(tokenData, {
        refresh: false,
        expires_in: IMPERSONATION_TOKEN_EXPIRATION,
      }),
    )
  } catch (error) {
    next(error)
  }
}

module.exports = {
  searchUser,
  getUserById,
  getPersonalInfo,
  deleteUser,
  createUser,
  logout,
  updateUser,
  updateUserPicture,
  recoveryAuth,
  sendVerificationEmail,
  resendVerificationEmail,
  generateExtendedAuthToken,
  impersonateUser,
}
