import {
  apiGetSystemCategories,
  apiGetTagsByCategory,
  apiCreateOrganizationTag,
  apiDeleteTag,
  apiUpdateTag,
} from "@/api/studio-api/tag"
import i18n from "@/i18n"
import { findTagsCategory } from "@/tools/tags/findTagsCategory.js"

// Tags of one organization, at ["org", organizationId, "tags"]. The tags
// of the favorites and shared medias span organizations: they stay in the
// global `tags` module.
function withEditedTag(tag, editedTag) {
  if (tag._id !== editedTag._id) return tag
  return { ...tag, ...editedTag, mediaCount: tag.mediaCount }
}

export function createTagsModule(organizationId) {
  return {
    namespaced: true,
    // A function: one fresh state per organization
    state: () => ({
      categories: [],
      // Tags of the folder shown, with its media counts
      tags: [],
      // Every tag of the organization, for the explorer's filter
      allTags: [],
      // Last request sent of each fetch: an older answer landing late is
      // dropped, the newer request never is (folder A then B shows B)
      tagsRequest: 0,
      allTagsRequest: 0,
    }),
    getters: {
      categories(state) {
        return state.categories
      },
      tags(state) {
        return state.tags
      },
      allTags(state) {
        return state.allTags
      },
      tagsCategory(state) {
        return findTagsCategory(state.categories)
      },
    },
    mutations: {
      setCategories(state, categories) {
        state.categories = categories
      },
      setTags(state, tags) {
        state.tags = tags
      },
      setAllTags(state, tags) {
        state.allTags = tags
      },
      startTagsRequest(state) {
        state.tagsRequest += 1
      },
      startAllTagsRequest(state) {
        state.allTagsRequest += 1
      },
      addTag(state, tag) {
        state.tags = [...state.tags, tag]
        state.allTags = [...state.allTags, tag]
      },
      // Each list keeps its own media count: the edited tag comes from one of
      // them (the folder's tags count the folder's media only)
      replaceTag(state, tag) {
        state.tags = state.tags.map((t) => withEditedTag(t, tag))
        state.allTags = state.allTags.map((t) => withEditedTag(t, tag))
      },
      removeTag(state, tagId) {
        state.tags = state.tags.filter((t) => t._id !== tagId)
        state.allTags = state.allTags.filter((t) => t._id !== tagId)
      },
    },
    actions: {
      // folderId: a folder's tags, null for the root, undefined for all
      async fetchTags({ commit, state }, { folderId } = {}) {
        commit("startTagsRequest")
        const request = state.tagsRequest
        try {
          const categories = await apiGetSystemCategories(organizationId)
          const tagsCategory = findTagsCategory(categories)
          const tags = tagsCategory
            ? await apiGetTagsByCategory(organizationId, tagsCategory._id, {
                folderId,
              })
            : []
          if (request !== state.tagsRequest) return
          commit("setCategories", categories)
          commit("setTags", tags)
        } catch (error) {
          console.error(`Tags of ${organizationId} fetch failed`, error)
          throw error
        }
      },
      async fetchAllTags({ commit, state }) {
        commit("startAllTagsRequest")
        const request = state.allTagsRequest
        try {
          const categories = await apiGetSystemCategories(organizationId)
          const tagsCategory = findTagsCategory(categories)
          const tags = tagsCategory
            ? await apiGetTagsByCategory(organizationId, tagsCategory._id)
            : []
          if (request !== state.allTagsRequest) return
          // Also needed to create a tag in an organization whose folder
          // tags were never fetched (a favorite of another organization)
          commit("setCategories", categories)
          commit("setAllTags", tags)
        } catch (error) {
          console.error(`All tags of ${organizationId} fetch failed`, error)
          throw error
        }
      },
      async createTag({ commit, getters }, tag) {
        try {
          const tagsCategory = getters.tagsCategory
          if (!tagsCategory) {
            throw new Error(`No tags category loaded for ${organizationId}`)
          }
          const data = await apiCreateOrganizationTag(
            organizationId,
            tagsCategory._id,
            tag.name,
            tag.description,
            tag.color,
            tag.emoji,
          )
          commit("addTag", data)
          notify(
            commit,
            "success",
            i18n.t("manage_tags.tag_create_notification"),
          )
          return data
        } catch (error) {
          console.error("Error creating tag in store:", error)
          notify(
            commit,
            "error",
            error.status === 409
              ? i18n.t("manage_tags.error_tag_name_exists")
              : i18n.t("manage_tags.error_creating_tag"),
          )
          throw error
        }
      },
      async updateTag({ commit }, tag) {
        try {
          await apiUpdateTag(organizationId, tag._id, {
            name: tag.name,
            description: tag.description,
            color: tag.color,
            emoji: tag.emoji,
          })
          commit("replaceTag", tag)
          notify(
            commit,
            "success",
            i18n.t("manage_tags.tag_update_notification"),
          )
        } catch (error) {
          console.error("Error updating tag in store:", error)
          notify(
            commit,
            "error",
            error.status === 409
              ? i18n.t("manage_tags.error_tag_name_exists")
              : i18n.t("manage_tags.error_updating_tag"),
          )
          throw error
        }
      },
      async deleteTag({ commit }, tag) {
        try {
          const data = await apiDeleteTag(organizationId, tag._id)
          commit("removeTag", tag._id)
          notify(
            commit,
            "success",
            i18n.t("manage_tags.tag_delete_notification"),
          )
          return data
        } catch (error) {
          console.error("Error deleting tag in store:", error)
          notify(commit, "error", i18n.t("manage_tags.error_deleting_tag"))
          // The component must not think the deletion succeeded
          throw error
        }
      },
    },
  }
}

function notify(commit, type, message) {
  commit("system/addNotification", { message, type }, { root: true })
}
