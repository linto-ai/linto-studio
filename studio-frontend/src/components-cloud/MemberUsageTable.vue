<template>
  <div class="member-usage">
    <div class="member-usage__head">
      <h3 class="member-usage__title">
        {{ $t("billing.member_usage.title") }}
      </h3>
      <div class="member-usage__plan">
        <span class="member-usage__plan-name">{{ planLabel }}</span>
        <span class="member-usage__seats">{{
          $t("billing.member_usage.seats", { n: seatCount })
        }}</span>
      </div>
    </div>

    <table class="member-usage__table" v-if="rows.length">
      <thead>
        <tr>
          <th>{{ $t("billing.member_usage.member") }}</th>
          <th>{{ $t("billing.member_usage.seat") }}</th>
          <th>{{ $t("billing.meter.import") }}</th>
          <th>{{ $t("billing.meter.ai") }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="m in rows" :key="m.userId">
          <td class="member-usage__member">
            <UserInfoInline
              v-if="m.user"
              :user="m.user"
              :userId="m.userId"
              :role="m.role" />
            <span v-else class="member-usage__uid">{{ m.userId }}</span>
          </td>
          <td>
            <span
              v-if="m.isSeat"
              class="member-usage__badge"
              :title="$t('billing.member_usage.billable')"
              >●</span
            >
            <span v-else class="member-usage__free">—</span>
          </td>
          <td>{{ fmtMinutes(m.import) }}</td>
          <td>{{ m.ai }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else class="member-usage__empty">
      {{ $t("billing.member_usage.empty") }}
    </p>
  </div>
</template>

<script>
import UserInfoInline from "@/components/molecules/UserInfoInline.vue"
import { isCollaboratorRole } from "@/tools/seats/isCollaboratorRole.js"
import { organizationStoreMixin } from "@/mixins/organizationStore.js"
import { mapOrgGetters } from "@/tools/store/mapOrgGetters.js"
import { mapOrgActions } from "@/tools/store/mapOrgActions.js"

export default {
  name: "MemberUsageTable",
  components: { UserInfoInline },
  mixins: [organizationStoreMixin],
  computed: {
    // A billing settings table, like the settings modal opened from
    // org-less pages too (user settings): the default organization there
    organizationId() {
      return (
        this.$route.params.organizationId ??
        this.$store.getters["organizations/getDefaultOrganizationId"]
      )
    },
    ...mapOrgGetters({
      usageByMember: { name: "billing/usageByMember", fallback: null },
      planLabel: { name: "billing/planLabel", fallback: "" },
      members: { name: "members/users", fallback: [] },
      allUsers: { name: "members/allUsers", fallback: [] },
    }),

    rows() {
      const usage = (this.usageByMember && this.usageByMember.members) || {}
      const all = this.allUsers || []
      return this.members.map((m) => {
        const u = usage[m.userId] || {}
        return {
          userId: m.userId,
          // full user object (name/avatar) resolved like every other
          // UserInfoInline caller; undefined until allUsers loads (guarded in template).
          user: all.find((x) => x._id === m.userId),
          role: m.role,
          isSeat: isCollaboratorRole(m.role),
          import: (u["import.minutes"] || {}).used || 0,
          ai: (u["ai.credits"] || {}).used || 0,
        }
      })
    },
    seatCount() {
      if (this.usageByMember && typeof this.usageByMember.seats === "number")
        return this.usageByMember.seats
      return this.rows.filter((r) => r.isSeat).length
    },
  },
  watch: {
    organizationId() {
      this.load()
    },
  },
  mounted() {
    this.load()
  },
  methods: {
    ...mapOrgActions({
      fetchUsageByMember: "billing/fetchUsageByMember",
      loadOrganizationAllUsers: "members/loadAllUsers",
    }),
    load() {
      if (!this.organizationId) return
      this.fetchUsageByMember().catch((error) =>
        console.error("Member usage load failed", error),
      )
      this.loadOrganizationAllUsers().catch((error) =>
        console.error("Organization users load failed", error),
      )
    },
    fmtMinutes(min) {
      min = Math.round(min || 0)
      const h = Math.floor(min / 60)
      const mn = min % 60
      if (h > 0) return `${h}h${mn > 0 ? mn + "min" : ""}`
      return `${mn}min`
    },
  },
}
</script>

<style lang="scss" scoped>
.member-usage {
  margin-top: 1.5em;

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.5em;
  }
  &__title {
    margin: 0;
  }
  &__plan {
    display: flex;
    gap: 0.5em;
    align-items: center;
    font-size: 0.85rem;
  }
  &__plan-name {
    font-weight: 600;
    color: var(--primary-color);
  }
  &__seats {
    color: var(--neutral-60);
  }
  &__table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;

    th,
    td {
      text-align: left;
      padding: 0.5em 0.75em;
      border-bottom: 1px solid var(--neutral-30);
    }
    th {
      color: var(--neutral-60);
      font-weight: 600;
      font-size: 0.78rem;
    }
    td:nth-child(n + 3),
    th:nth-child(n + 3) {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
  }
  &__badge {
    color: var(--success-color, #30a46c);
  }
  &__free {
    color: var(--neutral-40);
  }
  &__empty {
    color: var(--neutral-60);
    font-size: 0.88rem;
  }
}
</style>
