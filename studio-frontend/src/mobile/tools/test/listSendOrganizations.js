import test from "ava"
import { listSendOrganizations } from "../listSendOrganizations.js"
import { ORGANIZATION_PERMISSIONS } from "../../../const/organizationPermissions.js"
import { ORGANIZATION_ROLES } from "../../../const/organizationRoles.js"

const { UPLOAD } = ORGANIZATION_PERMISSIONS
const { UPLOADER, MEMBER } = ORGANIZATION_ROLES

function organization(id, displayName, fields = {}) {
  return {
    _id: id,
    displayName,
    permissions: UPLOAD,
    role: UPLOADER,
    users: [{ userId: "u1" }, { userId: "u2" }],
    ...fields,
  }
}

test("listSendOrganizations() puts the personal space first, then sorts by name", (t) => {
  const list = listSendOrganizations([
    organization("b", "Projet Alpha"),
    organization("a", "Comité de pilotage"),
    organization("p", "Mon espace", { personal: true, users: [{}] }),
  ])
  t.deepEqual(list, [
    { id: "p", name: "Mon espace", personal: true, memberCount: 1 },
    { id: "a", name: "Comité de pilotage", personal: false, memberCount: 2 },
    { id: "b", name: "Projet Alpha", personal: false, memberCount: 2 },
  ])
})

test("listSendOrganizations() leaves out where the user cannot upload", (t) => {
  const list = listSendOrganizations([
    organization("ok", "Ok"),
    organization("role", "Role", { role: MEMBER }),
    organization("perm", "Permission", { permissions: 0 }),
  ])
  t.deepEqual(
    list.map((item) => item.id),
    ["ok"],
  )
})
