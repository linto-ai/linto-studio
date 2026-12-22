<template>
  <div class="main-container flex col gap-small">
    <h1>Linto components</h1>

    <h3>Button - variants</h3>
    <div class="flex wrap gap-small">
      <Button
        v-for="variant in buttonVariants"
        :key="variant"
        :variant="variant"
        icon="users"
        :label="variant" />
    </div>

    <h3>Button - destructive intent</h3>
    <div class="flex wrap gap-small">
      <Button
        v-for="variant in buttonVariants"
        :key="variant"
        :variant="variant"
        intent="destructive"
        icon="trash"
        :label="variant" />
    </div>

    <h3>Button - sizes</h3>
    <div class="flex wrap align-center gap-small">
      <Button
        v-for="size in buttonSizes"
        :key="size"
        variant="primary"
        :size="size"
        icon="microphone"
        :label="size" />
    </div>

    <h3>Button - icon only</h3>
    <div class="flex wrap align-center gap-small">
      <Button
        v-for="variant in buttonVariants"
        :key="variant"
        :variant="variant"
        icon="gear"
        :aria-label="variant" />
      <Button
        v-for="size in buttonSizes"
        :key="size"
        variant="secondary"
        :size="size"
        icon="plus"
        :aria-label="size" />
    </div>

    <h3>Button - states</h3>
    <div class="flex wrap gap-small">
      <Button variant="primary" icon-right="caret-right" label="Icon right" />
      <Button variant="primary" loading label="Loading" />
      <Button variant="secondary" loading label="Loading" />
      <Button variant="primary" disabled label="Disabled" />
      <Button variant="secondary" disabled label="Disabled" />
      <Button disabled label="Disabled" />
      <Button variant="link" disabled label="Link disabled" />
      <Button variant="text" disabled label="Text disabled" />
      <Button variant="primary" hovered label="Hovered" />
      <Button hovered label="Hovered" />
    </div>

    <h3>Button - block and multiline</h3>
    <div class="flex col gap-small">
      <Button
        variant="primary"
        size="lg"
        block
        icon="broadcast"
        label="Block, lg" />
      <Button variant="secondary" size="lg" block label="Block secondary" />
      <div class="components-narrow">
        <Button
          variant="secondary"
          multiline
          label="A multiline label long enough to wrap on two lines" />
      </div>
      <div class="components-narrow">
        <Button
          variant="secondary"
          label="A single line label too long for its button" />
      </div>
    </div>

    <h3>Button - as a link</h3>
    <div class="flex wrap gap-small">
      <Button
        variant="secondary"
        href="#"
        icon="arrow-square-out"
        label="href" />
      <Button variant="secondary" :to="{ name: 'components' }" label="to" />
      <Button
        variant="secondary"
        :to="{ name: 'components' }"
        disabled
        label="to, disabled" />
    </div>

    <h3>Button - as a label (htmlFor)</h3>
    <div class="flex wrap gap-small">
      <input id="components-file" type="file" class="hidden" />
      <Button
        variant="secondary"
        html-for="components-file"
        icon="upload-simple"
        label="Choose a file" />
      <Button
        variant="secondary"
        html-for="components-file"
        disabled
        label="Disabled" />
    </div>

    <h3>NotificationBanner - variants</h3>
    <div class="flex col gap-small">
      <NotificationBanner
        v-for="banner in notificationBanners"
        :key="banner.variant"
        :variant="banner.variant"
        :icon="banner.icon">
        {{ banner.variant }}: a message for the user
      </NotificationBanner>
    </div>

    <h3>NotificationBanner - align start, actions</h3>
    <div class="flex col gap-small">
      <NotificationBanner variant="warning" icon="warning" align="start">
        A longer message, aligned at the start, that wraps on several lines next
        to its action.
        <template #actions>
          <Button variant="secondary" size="sm" icon="plus" label="Action" />
        </template>
      </NotificationBanner>
      <NotificationBanner variant="error" icon="warning-circle" align="start">
        A message without action, aligned at the start.
      </NotificationBanner>
    </div>

    <h3>SessionStatusBanner - live credit</h3>
    <div class="flex col">
      <SessionStatusBanner
        v-for="banner in liveCreditBanners"
        :key="banner.name"
        websocket-status="connected"
        :live-credit="banner.liveCredit"
        :can-buy-live-pack="banner.canBuyLivePack" />
    </div>

    <h3>ShareButton - private / public</h3>
    <div class="flex gap-medium">
      <ShareButton :isPublic="false" />
      <ShareButton :isPublic="true" />
    </div>

    <h3>Headings - h1 to h5</h3>
    <div class="flex col gap-tiny">
      <h1>Heading 1</h1>
      <h2>Heading 2</h2>
      <h3>Heading 3</h3>
      <h4>Heading 4</h4>
      <h5>Heading 5</h5>
    </div>
    <p class="components-hint">
      h1-h4 have a real theme style (themes/LinTO-green/style/text.scss). h5 has
      none — plain browser default. In practice, h4 is rarely used as-is: see
      the 3 utility classes below, which is what most screens actually reach for
      on top of it.
    </p>

    <h3>h4 utility classes - .field-label / .card-title / .section-caption</h3>
    <div class="flex col gap-small">
      <h4 class="field-label">Field label (FormInput)</h4>
      <h4 class="card-title">Card title (template name, sub-section)</h4>
      <h4 class="section-caption">Section caption (muted, above a list)</h4>
    </div>

    <h3>Avatar - content (src / icon / text / emoji / fallback slot)</h3>
    <div class="flex gap-small align-center">
      <Avatar src="/pictures/missing.jpg" text="?" />
      <Avatar icon="house" />
      <Avatar text="TD" />
      <Avatar emoji="1f600" />
      <Avatar><ph-icon name="star" /></Avatar>
    </div>
    <p class="components-hint">
      The first one points at a missing image on purpose — it falls back to the
      default avatar picture (AvatarImage's own error handling).
    </p>

    <h3>Avatar - tone (primary / soft / neutral)</h3>
    <div class="flex gap-small align-center">
      <Avatar icon="house" tone="primary" />
      <Avatar icon="house" tone="soft" />
      <Avatar icon="house" tone="neutral" />
    </div>
    <div class="flex gap-small align-center">
      <Avatar text="TD" tone="primary" />
      <Avatar text="TD" tone="soft" />
      <Avatar text="TD" tone="neutral" />
    </div>

    <h3>Avatar - size (xs / sm / md / lg / xl) and circle</h3>
    <div class="flex gap-small align-center">
      <Avatar icon="house" tone="soft" size="xs" />
      <Avatar icon="house" tone="soft" size="sm" />
      <Avatar icon="house" tone="soft" size="md" />
      <Avatar icon="house" tone="soft" size="lg" />
      <Avatar icon="house" tone="soft" size="xl" />
      <Avatar text="TD" tone="primary" size="xl" circle />
    </div>

    <h3>Avatar - padded (room around the icon)</h3>
    <div class="flex gap-small align-center">
      <Avatar icon="microphone" size="md" circle />
      <Avatar icon="microphone" size="md" circle padded />
      <Avatar icon="microphone" size="xl" circle />
      <Avatar icon="microphone" size="xl" circle padded />
    </div>

    <h3>PhIcon - size="auto" inherits the ambient font-size</h3>
    <div class="flex gap-small align-center">
      <span style="font-size: 1rem">
        <ph-icon name="star" size="auto" />
      </span>
      <span style="font-size: 2rem">
        <ph-icon name="star" size="auto" />
      </span>
      <span style="font-size: 3rem">
        <ph-icon name="star" size="auto" />
      </span>
    </div>
    <p class="components-hint">
      No explicit size prop passed to any of the 3 icons above — each one
      follows the font-size of its own wrapper (1rem / 2rem / 3rem).
    </p>

    <h3>PackOffer - a pack to buy (radio, v-model)</h3>
    <fieldset class="components-pack-row">
      <PackOffer
        v-for="pack in demoPackOffers"
        :key="pack.packKey"
        v-model="demoSelectedPackKey"
        name="demo-pack"
        :pack="pack" />
    </fieldset>
    <p class="components-hint">
      Chosen: {{ demoSelectedPackKey }}. The card rings itself from the radio it
      holds (:has(:checked)): click a card or use the arrow keys.
    </p>

    <h3>PackLot - a bought pack (in use / offered / files / spent)</h3>
    <div class="components-pack-row">
      <PackLot v-for="lot in demoPackLots" :key="lot.id" :lot="lot" />
    </div>

    <FormInput :field="fieldInput" />
    <FormInput :field="fieldInputError" />
    <FormInput :field="fieldInputDisabled" disabled />
    <FormInput :field="fieldInputReadonly" readonly />
    <FormInput :field="dateTimeInput" />

    <h3>FormInput - leading icon (field.leadingIcon)</h3>
    <FormInput :field="fieldInputIcon" :inputFullWidth="true" />
    <FormInput :field="fieldInputIconError" :inputFullWidth="true" />
    <FormInput
      :field="fieldInputIconDisabled"
      disabled
      :inputFullWidth="true" />
    <DurationInput :field="fieldDuration" v-model="fieldDuration.value" />

    <h3>FormCheckbox - unchecked / checked / disabled</h3>
    <FormCheckbox
      :field="fieldCheckbox"
      @input="fieldCheckbox.value = $event" />
    <FormCheckbox
      :field="fieldCheckboxChecked"
      @input="fieldCheckboxChecked.value = $event" />
    <FormCheckbox :field="fieldCheckboxDisabled" disabled />

    <PopoverList :items="popoverItems" v-model="popoverValue" class="relative">
      <!-- <template #trigger="{ open }">
        <Button variant="tertiary" size="sm"> {{ popoverValue }} </Button>
      </template> -->
    </PopoverList>
    <PopoverList
      :items="popoverSingleItems"
      v-model="popoverSingleValue"
      selection
      multiple
      placeholder="Un seul fruit"
      class="relative" />
    <PopoverList
      :items="popoverSingleItemsWithoutDescription"
      v-model="popoverSingleWithoutDescriptionValue"
      selection
      multiple
      placeholder="Un seul fruit, sans description"
      class="relative" />
    <PopoverList
      :items="popoverItems"
      v-model="popoverMultiValue"
      selection
      multiple
      searchable
      :closeOnItemClick="false"
      class="relative" />
    <PopoverList
      :items="popoverLockedItems"
      v-model="popoverLockedValue"
      selection
      multiple
      class="relative" />
    <PopoverList
      :items="popoverItems"
      v-model="popoverSearchValue"
      searchable
      aria-label="Rechercher un fruit"
      placeholder="Avec recherche"
      class="relative" />
    <div class="flex col gap-tiny">
      <span>LanguagePicker - value: {{ pickerLanguages }}</span>
      <LanguagePicker
        label="Langue"
        :value="pickerLanguages"
        :options="pickerLanguageOptions"
        @input="changePickerLanguages" />
    </div>
    <h3>FolderPicker - demo folders</h3>
    <div class="flex col gap-tiny">
      <span>value: {{ demoFolderId }}</span>
      <BareModal
        v-model="isDemoFolderPickerOpen"
        aria-label="FolderPicker demo"
        size="lg"
        cancel-on-escape>
        <template #trigger="{ open }">
          <Button
            variant="secondary"
            icon="folder"
            label="Open the demo picker"
            @click="open" />
        </template>
        <template #content>
          <FolderPicker
            :folders="demoFolders"
            :folder-id="demoFolderId"
            title="Enregistrer « reunion-equipe-03-12.m4a » dans…"
            :confirm-label="(name) => `Enregistrer dans « ${name} »`"
            :recent-folder-ids="demoRecentFolderIds"
            :can-create-folder-in="() => true"
            :create-folder="createDemoFolder"
            @select="selectDemoFolder"
            @cancel="isDemoFolderPickerOpen = false" />
        </template>
      </BareModal>
    </div>
    <h3>HotwordDictionaries - editable / readOnly</h3>
    <div class="flex wrap gap-small">
      <Modal title="HotwordDictionaries" size="lg" :withActions="false">
        <template #trigger="{ open }">
          <Button
            variant="secondary"
            icon="book-open"
            label="Open the dictionaries"
            @click="open" />
        </template>
        <template #content>
          <div class="components-dictionaries">
            <HotwordDictionaries
              v-model="demoDictionaryId"
              :dictionaries="demoDictionaries"
              :nameError.sync="demoDictionaryNameError"
              @create="createDemoDictionary"
              @rename="renameDemoDictionary"
              @set-favorite="setDemoFavoriteDictionary"
              @delete="deleteDemoDictionary"
              @add-words="addDemoWords"
              @remove-word="removeDemoWord" />
          </div>
        </template>
      </Modal>
      <Modal
        title="HotwordDictionaries readOnly"
        size="lg"
        :withActions="false">
        <template #trigger="{ open }">
          <Button
            variant="secondary"
            icon="eye"
            label="Open the read-only dictionaries"
            @click="open" />
        </template>
        <template #content>
          <div class="components-dictionaries">
            <HotwordDictionaries
              v-model="demoDictionaryId"
              :dictionaries="demoDictionaries"
              readOnly />
          </div>
        </template>
      </Modal>
    </div>
    <h3>FolderPickerField - store folders</h3>
    <div class="flex col gap-tiny">
      <span>value: {{ storeFolderId }}</span>
      <FolderPickerField
        :organization-id="demoOrganizationId"
        v-model="storeFolderId"
        title="Enregistrer « demo.m4a » dans…"
        :confirm-label="(name) => `Enregistrer dans « ${name} »`" />
      <FolderPickerField
        :organization-id="demoOrganizationId"
        :value="null"
        mixed
        title="Déplacer 3 médias vers…"
        :confirm-label="(name) => `Déplacer dans « ${name} »`" />
      <FolderPickerField
        :organization-id="demoOrganizationId"
        :value="storeFolderId"
        readonly
        title="Lecture seule"
        :confirm-label="(name) => name" />
    </div>
    <OrgaRoleSelector v-model="role" />
    <OrgaRoleSelector v-model="role" readonly />
    <div class="flex col gap-tiny">
      <span>SegmentedControl - value: {{ segmentedValue }}</span>
      <SegmentedControl v-model="segmentedValue" :options="segmentedOptions" />
    </div>
    <div class="flex col gap-tiny">
      <span>OrganizationSelector - value: {{ pickedOrganizationId }}</span>
      <OrganizationSelector
        v-model="pickedOrganizationId"
        :pinnedItems="organizationPinnedItems"
        searchPlaceholder="Rechercher une organisation" />
    </div>
    <GenericTable
      :content="tableContent"
      :columns="tableColumns"
      sortListDirection="asc"
      sortListKey="name">
      <template #cell-role="{ value }">
        <OrgaRoleSelector v-model="value" readonly />
      </template>
      <template #cell-actions="{ value }">
        <Button label="a button" />
      </template>
    </GenericTable>
  </div>
</template>
<script>
import { bus } from "@/main.js"
import FormInput from "../components/molecules/FormInput.vue"
import FormCheckbox from "@/components/molecules/FormCheckbox.vue"
import EMPTY_FIELD from "@/const/emptyField"
import formatDateTimeToIso from "@/tools/date/formatDateTimeToIso"
import DurationInput from "@/components/molecules/DurationInput.vue"
import OrgaRoleSelector from "@/components/molecules/OrgaRoleSelector.vue"
import OrganizationSelector from "@/components/molecules/OrganizationSelector.vue"
import GenericTable from "@/components/molecules/GenericTable.vue"
import SegmentedControl from "@/components/molecules/SegmentedControl.vue"
import PackLot from "@/components-cloud/PackLot.vue"
import PackOffer from "@/components-cloud/PackOffer.vue"
import NotificationBanner from "@/components/atoms/NotificationBanner.vue"
import SessionStatusBanner from "@/components/molecules/SessionStatusBanner.vue"
import ShareButton from "@/components/molecules/ShareButton.vue"
import { computePackGroups } from "@/tools/billing/pack/computePackGroups"
import { computePackLots } from "@/tools/billing/pack/computePackLots"
import LanguagePicker from "@/components/transcriptionCreate/LanguagePicker.vue"
import { parseHotwords } from "@/tools/parseHotwords.js"
import { AUTO_LANGUAGE } from "@/const/transcriptionCreate.js"
import { MICROSOFT_LANGUAGES } from "@/const/microsoftLanguages.js"
import { computeLanguageSelection } from "@/tools/transcriptionCreate/computeLanguageSelection.js"
import BareModal from "@/components/molecules/BareModal.vue"
import Modal from "@/components/molecules/Modal.vue"
import HotwordDictionaries from "@/components/HotwordDictionaries.vue"
import { generateId } from "@/tools/generateId.js"
import FolderPicker from "@/components/folderPicker/FolderPicker.vue"
import FolderPickerField from "@/components/folderPicker/FolderPickerField.vue"

// Every language of the longest provider list, as the summary step gets them:
// detection first, then bare codes.
const DEMO_LANGUAGE_CODES = [
  AUTO_LANGUAGE,
  ...new Set(MICROSOFT_LANGUAGES.map((code) => code.split("-")[0])),
]

// API-shaped folders (flat list with parentId and own count), for the picker
const DEMO_FOLDERS = [
  { _id: "meetings", name: "Réunions", parentId: null, conversationCount: 12 },
  {
    _id: "weekly",
    name: "Hebdo équipe",
    parentId: "meetings",
    conversationCount: 8,
  },
  {
    _id: "product",
    name: "Comité produit",
    parentId: "meetings",
    conversationCount: 3,
  },
  { _id: "tests", name: "Tests", parentId: null, conversationCount: 0 },
  {
    _id: "bench",
    name: "Benchmarks 2026",
    parentId: "tests",
    conversationCount: 4,
  },
  { _id: "english", name: "Anglais", parentId: "bench", conversationCount: 6 },
  {
    _id: "noise",
    name: "Bruit de fond",
    parentId: "bench",
    conversationCount: 2,
  },
  { _id: "french", name: "Français", parentId: "bench", conversationCount: 9 },
  {
    _id: "multi",
    name: "Multilingue",
    parentId: "bench",
    conversationCount: 1,
  },
  { _id: "visio", name: "Visio", parentId: null, conversationCount: 5 },
  {
    _id: "live",
    name: "Événements Live",
    parentId: null,
    conversationCount: 7,
  },
  {
    _id: "long",
    name: "Un dossier au nom vraiment très long pour vérifier la troncature",
    parentId: "weekly",
    conversationCount: 1,
  },
]
const DEMO_SAVE_DELAY = 3000
// A new folder of that name fails, to try the field staying open
const DEMO_FAILING_FOLDER_NAME = "erreur"
const DEMO_RECENT_FOLDER_IDS = ["weekly", "french", "visio", "live", "product"]

// API-shaped hotword dictionaries
const DEMO_DICTIONARIES = [
  {
    _id: "technical",
    name: "Technique",
    words: parseHotwords(
      `Ansible, API Gateway, backlog, Ceph, CI/CD, diarisation, Docker,
      Elasticsearch, FastAPI, GitLab, Grafana, Helm, Jenkins, Kafka, Keycloak,
      Kubernetes, LinTO, LLM, MongoDB, MQTT, NATS, Nginx, OAuth, OpenID,
      PostgreSQL, Prometheus, RabbitMQ, Redis, SAML, speech-to-text,
      sprint review, Terraform, timecode, Traefik, Vault, Vue.js, WebSocket,
      Yjs, 3D`,
    ),
  },
  {
    _id: "customers",
    name: "Clients et partenaires",
    words: parseHotwords(
      `Airbus, Banque de France, CNRS, Dassault, EDF, Inria, La Poste, Orange,
      Renault, SNCF, Thales, Université de Toulouse`,
    ),
  },
  {
    _id: "team",
    name: "Équipe",
    words: parseHotwords("Amélie, Damien, Élodie, Houda, Ilyes, Romain, Zoé"),
  },
]

// Catalog-shaped packs and API-shaped lots, for the pack cards below
const DEMO_PACKS = [
  { packKey: "live_5h", kind: "live", minutes: 300, amountCents: 4500 },
  { packKey: "live_20h", kind: "live", minutes: 1200, amountCents: 16000 },
  { packKey: "live_50h", kind: "live", minutes: 3000, amountCents: 35000 },
  {
    packKey: "transcription_5h",
    kind: "transcription",
    minutes: 300,
    amountCents: 1000,
  },
].map((pack) => ({ ...pack, currency: "eur" }))
const DEMO_LOTS = [
  {
    _id: "in-use",
    kind: "live",
    source: "stripe",
    minutes: 1200,
    remaining: 740,
  },
  {
    _id: "offered",
    kind: "live",
    source: "welcome",
    minutes: 16,
    remaining: 16,
  },
  {
    _id: "files",
    kind: "transcription",
    source: "stripe",
    minutes: 300,
    remaining: 225,
  },
  { _id: "spent", kind: "live", source: "stripe", minutes: 300, remaining: 0 },
].map((lot) => ({
  ...lot,
  created: "2026-03-12T12:00:00Z",
  expiresAt: "2099-03-12T12:00:00Z",
}))
// Every look of the Button contract (see Button.vue), the mobile app has the
// same matrix at /m/components
const BUTTON_VARIANTS = [
  "primary",
  "secondary",
  "tertiary",
  "text",
  "transparent",
  "link",
]
const BUTTON_SIZES = ["xs", "sm", "md", "lg", "xl"]
// live block of GET /cloud/usage/:orgId, as the live page polls it
const LOW_LIVE_CREDIT = { balance: 7, lowBalance: true, unmetered: false }
const NO_LIVE_CREDIT = { balance: 0, lowBalance: true, unmetered: false }
const LIVE_CREDIT_BANNERS = [
  { name: "low-admin", liveCredit: LOW_LIVE_CREDIT, canBuyLivePack: true },
  { name: "low-member", liveCredit: LOW_LIVE_CREDIT, canBuyLivePack: false },
  { name: "none-admin", liveCredit: NO_LIVE_CREDIT, canBuyLivePack: true },
  { name: "none-member", liveCredit: NO_LIVE_CREDIT, canBuyLivePack: false },
]
const NOTIFICATION_BANNERS = [
  { variant: "info", icon: "info" },
  { variant: "warning", icon: "warning" },
  { variant: "success", icon: "check-circle" },
  { variant: "error", icon: "warning-circle" },
  { variant: "neutral", icon: "lightbulb" },
]

export default {
  props: {},
  data() {
    return {
      buttonVariants: BUTTON_VARIANTS,
      demoFolders: DEMO_FOLDERS,
      demoRecentFolderIds: DEMO_RECENT_FOLDER_IDS,
      demoFolderId: "bench",
      isDemoFolderPickerOpen: false,
      demoDictionaries: DEMO_DICTIONARIES,
      demoDictionaryId: "technical",
      demoDictionaryNameError: null,
      storeFolderId: null,
      buttonSizes: BUTTON_SIZES,
      notificationBanners: NOTIFICATION_BANNERS,
      liveCreditBanners: LIVE_CREDIT_BANNERS,
      demoPackOffers: computePackGroups(DEMO_PACKS).flatMap(
        (group) => group.packs,
      ),
      demoSelectedPackKey: "live_5h",
      demoPackLots: computePackLots(DEMO_LOTS),
      fieldInput: {
        label: "Type your name",
        error: null,
      },
      fieldInputError: {
        label: "Type your name",
        error: "This field is required",
      },
      fieldInputDisabled: {
        label: "Type your name",
        error: null,
        value: "i'm disabled",
      },
      fieldInputReadonly: {
        label: "Type your name",
        error: null,
        value: "i'm read only",
      },
      fieldInputIcon: {
        ...EMPTY_FIELD,
        label: "Lien de la visioconférence",
        placeholder: "https://meet.jit.si/...",
        leadingIcon: "link",
      },
      fieldInputIconError: {
        ...EMPTY_FIELD,
        label: "Lien de la visioconférence",
        placeholder: "https://meet.jit.si/...",
        leadingIcon: "link",
        error: "Lien invalide",
      },
      fieldCheckbox: {
        ...EMPTY_FIELD,
        label: "Conserver l'audio à la fin de la session",
        value: false,
      },
      fieldCheckboxChecked: {
        ...EMPTY_FIELD,
        label: "Pour un partage",
        value: true,
      },
      fieldCheckboxDisabled: {
        ...EMPTY_FIELD,
        label: "Option indisponible",
        value: false,
      },
      fieldInputIconDisabled: {
        ...EMPTY_FIELD,
        label: "Lien de la visioconférence",
        value: "https://meet.jit.si/LinagoraWeeklySync",
        leadingIcon: "link",
      },
      dateTimeInput: {
        ...EMPTY_FIELD,
        value: formatDateTimeToIso(
          new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        ),
        label: "Une date dans le futur",
        type: "datetime-local",
        customParams: {
          min: formatDateTimeToIso(new Date()),
        },
      },
      fieldDuration: {
        label: "duration",
        value: "7d",
      },
      popoverItems: [
        {
          id: "select-value-1",
          name: "Pineapple",
          description: "Sweet and tangy tropical fruit",
        },
        {
          id: "select-value-2",
          name: "Orange",
          description: "Citrusy and refreshing",
        },
        {
          id: "select-value-3",
          name: "Apple",
          description: "Crisp and juicy fruit",
          icon: "apple-logo",
        },
        {
          id: "select-value-4",
          name: "Banana",
          description: "Yellow and soft fruit",
        },
      ],
      popoverSingleItems: [
        {
          id: "select-value-1",
          name: "Pineapple",
          description: "Sweet and tangy tropical fruit",
        },
      ],
      popoverSingleValue: null,
      popoverSingleItemsWithoutDescription: [
        {
          id: "select-value-1",
          name: "Pineapple",
        },
      ],
      popoverSingleWithoutDescriptionValue: null,
      popoverValue: "select-value-1",
      popoverMultiValue: ["select-value-1", "select-value-3"],
      popoverSearchValue: null,
      popoverLockedItems: [
        { id: "company", name: "Company (locked)", locked: true },
        { id: "products", name: "Products" },
        { id: "team", name: "Team" },
      ],
      popoverLockedValue: [],
      pickerLanguages: [AUTO_LANGUAGE],
      pickerLanguageOptions: DEMO_LANGUAGE_CODES.map((code) => ({ code })),
      pickedOrganizationId: null,
      organizationPinnedItems: [
        {
          id: null,
          name: "Plateforme globale",
          icon: "globe-hemisphere-west",
        },
      ],
      role: 1,
      segmentedValue: "week",
      segmentedOptions: [
        { name: "day", label: "Jour" },
        { name: "week", label: "Semaine" },
        { name: "month", label: "Mois" },
      ],
      tableContent: [
        { _id: "1", name: "Alfred", role: 1 },
        { _id: "2", name: "Quentin", role: 2 },
      ],
      tableColumns: [
        { key: "name", label: "Nom", sortable: true, width: "1fr" },
        {
          key: "role",
          label: "Rôle",
          sortable: true,
          width: "1fr",
        },
        {
          key: "actions",
          width: "auto",
        },
      ],
    }
  },
  computed: {
    // A page without an organization in its URL: the one the user works in
    demoOrganizationId() {
      return this.$store.getters["organizations/activeOrganizationId"]
    },
  },
  mounted() {},
  methods: {
    selectDemoFolder(folderId) {
      this.demoFolderId = folderId
      this.isDemoFolderPickerOpen = false
    },
    // Slow on purpose: shows the field waiting, then its spinner.
    async createDemoFolder({ name, parentId }) {
      await new Promise((resolve) => setTimeout(resolve, DEMO_SAVE_DELAY))
      if (name === DEMO_FAILING_FOLDER_NAME) return null
      const folder = {
        _id: `demo-${this.demoFolders.length}`,
        name,
        parentId,
        conversationCount: 0,
      }
      this.demoFolders = [...this.demoFolders, folder]
      return folder
    },
    createDemoDictionary(name) {
      if (!this.checkDemoDictionaryName(name)) return
      const dictionary = { _id: generateId(), name, words: [] }
      this.demoDictionaries = [...this.demoDictionaries, dictionary]
      this.demoDictionaryId = dictionary._id
    },
    renameDemoDictionary({ id, name }) {
      if (!this.checkDemoDictionaryName(name, id)) return
      this.changeDemoDictionary(id, () => ({ name }))
    },
    setDemoFavoriteDictionary({ id, favorite }) {
      this.demoDictionaries = this.demoDictionaries.map((dictionary) => ({
        ...dictionary,
        favorite: favorite && dictionary._id === id,
      }))
    },
    deleteDemoDictionary(id) {
      this.demoDictionaries = this.demoDictionaries.filter(
        ({ _id }) => _id !== id,
      )
    },
    addDemoWords({ id, words }) {
      this.changeDemoDictionary(id, (dictionary) => ({
        words: [...dictionary.words, ...words],
      }))
    },
    removeDemoWord({ id, word }) {
      this.changeDemoDictionary(id, (dictionary) => ({
        words: dictionary.words.filter((item) => item !== word),
      }))
    },
    changeDemoDictionary(id, computeChanges) {
      this.demoDictionaries = this.demoDictionaries.map((dictionary) =>
        dictionary._id === id
          ? { ...dictionary, ...computeChanges(dictionary) }
          : dictionary,
      )
    },
    // As the API does: a name is unique, whatever the case
    checkDemoDictionaryName(name, exceptId = null) {
      const isTaken = this.demoDictionaries.some(
        (dictionary) =>
          dictionary._id !== exceptId &&
          dictionary.name.toLowerCase() === name.toLowerCase(),
      )
      this.demoDictionaryNameError = isTaken
        ? this.$t("hotword_dictionaries.name_taken")
        : null
      return !isTaken
    },
    changePickerLanguages(next) {
      this.pickerLanguages = computeLanguageSelection(
        this.pickerLanguages,
        next,
      )
    },
  },
  components: {
    FormInput,
    FormCheckbox,
    DurationInput,
    OrgaRoleSelector,
    OrganizationSelector,
    GenericTable,
    SegmentedControl,
    PackLot,
    PackOffer,
    NotificationBanner,
    SessionStatusBanner,
    ShareButton,
    LanguagePicker,
    BareModal,
    Modal,
    HotwordDictionaries,
    FolderPicker,
    FolderPickerField,
  },
}
</script>

<style lang="scss" scoped>
.main-container {
  background-color: var(--background-primary);
  width: 500px;
  margin: auto;
  padding: 50px;
  box-shadow: var(--shadow-5);
}

.components-pack-row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--medium-gap);
  margin: 0;
  padding: var(--tiny-gap);
  border: none;
}

// The dictionaries fill it: the modal keeps one height whatever they hold
.components-dictionaries {
  height: min(40rem, calc(100vh - 12rem));
}

.components-narrow {
  width: 220px;
}

.components-hint {
  margin: 0;
  color: var(--text-secondary);
  font-size: 0.85rem;
}
</style>
