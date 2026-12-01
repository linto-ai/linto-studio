<template>
  <i18n path="organisation.media_retention.deletion_date" tag="span">
    <template #date>
      <strong>
        <time :datetime="deletionDate.toISOString()">{{
          deletionDateText
        }}</time>
      </strong>
    </template>
  </i18n>
</template>
<script>
// Date at which a media created now would be deleted
import { computeMediaRetentionEnd } from "@/tools/computeMediaRetentionEnd"

export default {
  props: {
    // { value, unit }, as saved on the organization
    retention: { type: Object, required: true },
  },
  computed: {
    deletionDate() {
      return computeMediaRetentionEnd(this.retention, new Date())
    },
    // The hour shows for a retention counted in hours
    deletionDateText() {
      const options = { dateStyle: "long" }
      if (this.retention.unit === "hour") options.timeStyle = "short"
      return new Intl.DateTimeFormat(this.$i18n.locale, options).format(
        this.deletionDate,
      )
    },
  },
}
</script>
