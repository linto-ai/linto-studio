<template>
  <Modal
    :title="$t('billing.backoffice.offers.compare_title')"
    :withActions="false"
    :withBodyPadding="false"
    size="xl">
    <template #trigger="{ open }">
      <Button
        variant="text"
        size="sm"
        icon="table"
        :label="$t('billing.backoffice.offers.compare_button')"
        @click="open" />
    </template>
    <table class="org-offers-table">
      <thead>
        <tr>
          <td class="org-offers-table__corner"></td>
          <th v-for="offer in ORG_OFFERS" :key="offer" scope="col">
            {{ $t(`billing.backoffice.offers.${offer}.name`) }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in ORG_OFFER_COMPARISON_ROWS" :key="row">
          <th scope="row">
            {{ $t(`billing.backoffice.offers.compare.${row}.label`) }}
          </th>
          <td v-for="offer in ORG_OFFERS" :key="offer">
            {{ $t(`billing.backoffice.offers.compare.${row}.${offer}`) }}
          </td>
        </tr>
      </tbody>
    </table>
  </Modal>
</template>

<script>
import {
  ORG_OFFERS,
  ORG_OFFER_COMPARISON_ROWS,
} from "@/const/backofficeOrgOffers.js"
import Modal from "@/components/molecules/Modal.vue"

// The offers side by side, to pick the one a customer needs
export default {
  name: "BackofficeOrgOffersModal",
  components: { Modal },
  data() {
    return { ORG_OFFERS, ORG_OFFER_COMPARISON_ROWS }
  },
}
</script>

<style lang="scss" scoped>
// TEMPORARY, DO NOT COPY: these table styles (fixed layout, sticky header,
// striped row headers) belong in a shared table component, not here. Until
// it exists, do not take this block as a model for another table.
// Flush with the modal: its body scrolls, the offer names stay on top
.org-offers-table {
  table-layout: fixed;
  border: none;
  border-radius: 0;
  overflow: visible;
  font-size: 0.875rem;
  line-height: 1.4;

  th,
  td {
    padding: 0.75rem 1rem;
    vertical-align: top;
  }

  thead th,
  &__corner {
    position: sticky;
    top: 0;
    z-index: 1;
    background-color: var(--primary-soft);
    border-bottom: var(--border-block);
  }

  &__corner {
    width: 12rem;
  }

  // The row label belongs to its row: same stripe, set apart by its weight
  tbody th {
    border-top: 1px solid var(--neutral-20);
    background-color: var(--background-primary);
    color: var(--text-secondary);
    font-weight: 600;
  }

  tbody tr:nth-child(even) th {
    background-color: var(--neutral-10);
  }

  tbody tr:first-child > * {
    border-top: none;
  }
}
</style>
