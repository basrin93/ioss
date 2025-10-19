<template>
  <v-dialog v-model="showFormDialog" max-width="1140" persistent scrollable>
    <v-card>
      <v-card-title class="d-flex justify-space-between align-center py-3 dialog-header">
        <span>
          {{ isCreatingClient ? 'Создание нового покупателя' : `Данные о реализации (${getSaleTypeDisplayName(currentFormType)})` }}
        </span>
        <v-btn v-if="!isCreatingClient" icon @click="handleCloseFormDialog">
          <v-icon>mdi-close</v-icon>
        </v-btn>
      </v-card-title>
      <v-divider></v-divider>
      
      <!-- ОСНОВНАЯ ФОРМА СДЕЛКИ -->
      <v-card-text v-if="!isCreatingClient" class="pa-4">
        <v-form ref="formRef" v-model="formValid">
          
          <!-- СЕКЦИЯ: Финансовые параметры -->
          <div class="form-section">
            <div class="section-label d-flex align-center justify-space-between">
              <span>Финансовые параметры</span>
              <v-icon small color="primary">mdi-calculator</v-icon>
            </div>
            <v-row dense>
              <v-col cols="6">
                <label class="field-label">Дата реализации <span class="required">*</span></label>
                <v-menu
                    v-model="dateMenu"
                    :close-on-content-click="false"
                    transition="scale-transition"
                    offset-y
                    max-width="290px"
                >
                  <template v-slot:activator="{ on }">
                    <v-text-field
                        :value="getFormattedDate(salesStore.generalForm.realizationDate)"
                        :rules="requiredRules"
                        dense
                        outlined
                        hide-details="auto"
                        readonly
                        placeholder="Выберите дату"
                        prepend-inner-icon="mdi-calendar"
                        v-on="on"
                        clearable
                        @click:clear="clearDate"
                    />
                  </template>
                  <v-date-picker
                      v-model="salesStore.generalForm.realizationDate"
                      @input="dateMenu = false"
                      locale="ru"
                      :first-day-of-week="1"
                      color="primary"
                  />
                </v-menu>
              </v-col>

              <v-col cols="6">
                <label class="field-label">Цена реализации <span class="required">*</span></label>
                <PriceField
                  :key="`price-field-${formResetKey}`"
                  name="realizationPrice"
                  :initial-value="salesStore.generalForm.realizationPrice"
                  :required="true"
                  :min="100000"
                  :max="999999999"
                  placeholder="Введите цену в рублях"
                  @update:value="onPriceUpdate"
                  @validation-change="onPriceValidationChange"
                />
              </v-col>
            </v-row>
            <v-row dense>
              <v-col cols="6">
                <label class="field-label">Дельта (руб.)</label>
                <v-text-field
                    :value="salesStore.currentDelta.rub"
                    dense
                    outlined
                    readonly
                    hide-details
                    class="calculated-field"
                />
              </v-col>

              <v-col cols="6">
                <label class="field-label">Дельта (%)</label>
                <v-text-field
                    :value="salesStore.currentDelta.percent"
                    dense
                    outlined
                    readonly
                    hide-details
                    class="calculated-field"
                />
              </v-col>
            </v-row>
          </div>

          <!-- СЕКЦИЯ: Данные сделки (для денежной реализации) -->
          <template v-if="currentFormType === saleTypes.MONEY_REALIZATION">
            <div class="form-section">
              <div class="section-label d-flex align-center justify-space-between">
                <span>Данные сделки</span>
                <v-icon small color="primary">mdi-handshake</v-icon>
              </div>
              <v-row dense>
                <v-col cols="4">
                  <label class="field-label">Инициатор</label>
                  <v-select
                      v-model="salesStore.moneyForm.initiator"
                      :items="getFilteredItems('initiator', salesStore.saleInitiatorsForSelect)"
                      item-text="text"
                      item-value="value"
                      dense
                      outlined
                      hide-details="auto"
                      clearable
                      @click:clear="handleMoneyInitiatorClear"
                  >
                    <template #prepend-item>
                      <SelectSearchField filter-name="initiator" />
                    </template>
                  </v-select>
                </v-col>

                <v-col cols="4">
                  <label class="field-label">Договор <span class="required">*</span></label>
                  <v-text-field
                      v-model.trim="salesStore.moneyForm.contractNumber"
                      dense
                      outlined
                      hide-details="auto"
                      :rules="contractValidationRules"
                      placeholder="Номер договора"
                  />
                </v-col>

                <v-col cols="4">
                  <label class="field-label">Источник <span class="required">*</span></label>
                  <v-select
                      v-model="salesStore.generalForm.source"
                      :items="salesStore.sourcesForSelect"
                      item-text="text"
                      item-value="value"
                      dense
                      outlined
                      hide-details="auto"
                      :rules="requiredRules"
                  />
                </v-col>
              </v-row>
              
              <v-row dense>
                <v-col cols="12">
                  <label class="field-label">
                    Пояснение к источнику
                    <span v-if="salesStore.generalForm.source === 'other'" class="required">*</span>
                  </label>
                  <v-text-field
                      v-model.trim="salesStore.generalForm.sourceComment"
                      :placeholder="
                      salesStore.generalForm.source === 'other'
                        ? 'Введите пояснение'
                        : 'Дополнительная информация'
                    "
                      :rules="sourceCommentValidationRules"
                      dense
                      outlined
                      hide-details="auto"
                      :title="salesStore.generalForm.sourceComment"
                  />
                </v-col>
              </v-row>
            </div>
          </template>

          <!-- СЕКЦИЯ: Ответственные и договор (для лизинга) -->
          <template v-else>
            <div class="form-section">
              <div class="section-label d-flex align-center justify-space-between">
                <span>Ответственные лица</span>
                <v-icon small color="primary">mdi-account-group</v-icon>
              </div>
              <v-row dense>
                <v-col cols="4">
                  <label class="field-label">Инициатор</label>
                  <v-select
                      v-model="salesStore.leaseForm.initiator"
                      :items="getFilteredItems('initiator', salesStore.saleInitiatorsForSelect)"
                      item-text="text"
                      item-value="value"
                      dense
                      outlined
                      hide-details="auto"
                      clearable
                      @click:clear="handleLeaseInitiatorClear"
                  >
                    <template #prepend-item>
                      <SelectSearchField filter-name="initiator" />
                    </template>
                  </v-select>
                </v-col>

                <v-col cols="4">
                  <label class="field-label">Клиентский менеджер <span class="required">*</span></label>
                  <v-select
                      v-model="salesStore.leaseForm.clientManager"
                      :items="getFilteredItems('clientManager', salesStore.clientManagersForSelect)"
                      item-text="text"
                      item-value="value"
                      dense
                      outlined
                      hide-details="auto"
                      :rules="requiredRules"
                      clearable
                      @click:clear="handleClientManagerClear"
                  >
                    <template #prepend-item>
                      <SelectSearchField filter-name="clientManager" />
                    </template>
                  </v-select>
                </v-col>

                <v-col cols="4">
                  <label class="field-label">Руководитель группы</label>
                  <v-text-field
                      :value="getGroupLeaderDisplayName()"
                      dense
                      outlined
                      hide-details="auto"
                      readonly
                      placeholder="Выберите менеджера"
                      :class="{ 'readonly-field': true }"
                      :title="getGroupLeaderDisplayName()"
                  />
                </v-col>
              </v-row>
            </div>

            <div class="form-section">
              <div class="section-label d-flex align-center justify-space-between">
                <span>Данные сделки</span>
                <v-icon small color="primary">mdi-handshake</v-icon>
              </div>
              <v-row dense>
                <v-col cols="4">
                  <label class="field-label">Номер проекта <span class="required">*</span></label>
                  <v-text-field
                      v-model="salesStore.leaseForm.projectNumber"
                      dense
                      outlined
                      hide-details="auto"
                      :rules="projectNumberValidationRules"
                      placeholder="Номер проекта"
                      :title="salesStore.leaseForm.projectNumber"
                  />
                </v-col>

                <v-col cols="4">
                  <label class="field-label">Договор <span class="required">*</span></label>
                  <v-text-field
                      v-model="salesStore.leaseForm.leaseContract"
                      dense
                      outlined
                      hide-details="auto"
                      :rules="contractValidationRules"
                      placeholder="Номер договора"
                  />
                </v-col>

                <v-col cols="4">
                  <label class="field-label">Источник <span class="required">*</span></label>
                  <v-select
                      v-model="salesStore.generalForm.source"
                      :items="salesStore.sourcesForSelect"
                      item-text="text"
                      item-value="value"
                      dense
                      outlined
                      hide-details="auto"
                      :rules="requiredRules"
                  />
                </v-col>
              </v-row>
              <v-row dense>
                <v-col cols="12">
                  <label class="field-label">
                    Пояснение к источнику
                    <span v-if="salesStore.generalForm.source === 'other'" class="required">*</span>
                  </label>
                  <v-text-field
                      v-model.trim="salesStore.generalForm.sourceComment"
                      :placeholder="
                      salesStore.generalForm.source === 'other'
                        ? 'Введите пояснение'
                        : 'Дополнительная информация'
                    "
                      :rules="sourceCommentValidationRules"
                      dense
                      outlined
                      hide-details="auto"
                      :title="salesStore.generalForm.sourceComment"
                  />
                </v-col>
              </v-row>
            </div>
          </template>

          <!-- СЕКЦИЯ: Информация о покупателе -->
          <div class="form-section">
            <div class="section-label d-flex align-center justify-space-between">
              <span>Информация о покупателе</span>
              <v-icon small color="primary">mdi-account-details</v-icon>
            </div> 
            <v-row dense>
              <v-col cols="12">
                <RealizationClientSearchInput
                    v-model="searchedBuyerName"
                    @buyer-selected="onBuyerSelected"
                    @clear="onBuyerSearchClear"
                    @create-buyer-click="openCreateClientDialog"
                />
                <div class="text-caption grey--text mt-1">
                  * Поля заполняются автоматически при выборе из поиска
                </div>
              </v-col>
            </v-row>

            <v-row dense class="mt-2">
              <v-col cols="3">
                <label class="field-label">ИНН</label>
                <v-text-field
                    v-model="salesStore.generalForm.buyerInn"
                    dense
                    outlined
                    hide-details="auto"
                    :rules="innValidationRules"
                    :readonly="true"
                    :class="{ 'readonly-field': true }"
                    placeholder="Заполняется автоматически"
                    :title="salesStore.generalForm.buyerInn"
                />
              </v-col>

              <v-col cols="3">
                <label class="field-label">Покупатель <span class="required">*</span></label>
                <v-text-field
                    v-model="salesStore.generalForm.buyer"
                    dense
                    outlined
                    hide-details="auto"
                    :rules="buyerValidationRules"
                    :readonly="true"
                    :class="{ 'readonly-field': true }"
                    placeholder="Заполняется автоматически"
                    :title="salesStore.generalForm.buyer"
                />
              </v-col>

              <v-col cols="3">
                <label class="field-label">Телефон</label>
                <v-text-field 
                  v-model="salesStore.generalForm.buyerPhone"
                  dense
                  outlined
                  hide-details="auto"
                  :readonly="true"
                  :class="{ 'readonly-field': true }"
                  placeholder="Заполняется автоматически"
                  :title="salesStore.generalForm.buyerPhone"
                />
              </v-col>

              <v-col cols="3">
                <label class="field-label">Email</label>
                <v-text-field
                    v-model="salesStore.generalForm.buyerEmail"
                    dense
                    outlined
                    hide-details="auto"
                    :readonly="true"
                    :class="{ 'readonly-field': true }"
                    placeholder="Заполняется автоматически"
                    :title="salesStore.generalForm.buyerEmail"
                />
              </v-col>
            </v-row>
          </div>

        </v-form>
      </v-card-text>

      <!-- ФОРМА СОЗДАНИЯ ПОКУПАТЕЛЯ -->
      <v-card-text v-else class="pa-4">
        <RealizationCreateClient
          ref="createClientRef"
          :value="isCreatingClient"
          :hide-actions="true"
          @buyer-created="onBuyerCreatedFromDialog"
          @cancel="onCreateClientCancel"
          @input="isCreatingClient = $event"
        />
      </v-card-text>

      <v-divider></v-divider>
      
      <!-- ДЕЙСТВИЯ ДЛЯ ОСНОВНОЙ ФОРМЫ -->
      <v-card-actions v-if="!isCreatingClient" class="pa-4 dialog-actions">
        <v-btn outlined @click="handleCloseFormDialog">Отменить</v-btn>
        <v-btn color="primary" @click="openCreateClientDialog">
          <v-icon left small>mdi-plus</v-icon>
          Создать покупателя
        </v-btn>
        <v-spacer />
        <v-btn v-if="!isEditMode" color="primary" @click="saveSale" :disabled="!formValid">
          Сохранить
        </v-btn>
        <v-btn
            v-if="isEditMode && salesStore.hasSaleData"
            @click="confirmSale"
            :disabled="!formValid"
            class="ml-2"
        >
          Подтвердить сделку
        </v-btn>
      </v-card-actions>

      <!-- ДЕЙСТВИЯ ДЛЯ ФОРМЫ СОЗДАНИЯ ПОКУПАТЕЛЯ -->
      <v-card-actions v-else class="pa-4 dialog-actions">
        <v-btn outlined @click="onCreateClientCancel" class="ml-2">
          <v-icon left small>mdi-arrow-left</v-icon>
          Вернуться к сделке
        </v-btn>
        <v-spacer />
        <v-btn
          color="primary"
          @click="triggerClientCreation"
          :disabled="!canCreateClient"
          :loading="isClientCreating"
        >
          Создать покупателя
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, ref, watch, provide } from 'vue';
import { useCharacteristicsStore } from '@/Domains/StockDetails/Stores/characteristics';
import { useFeatures } from '@/composables/useFeatures';
import RealizationClientSearchInput from '@/Domains/StockDetails/Components/Realization/RealizationClientSearchInput/RealizationClientSearchInput.vue';
import RealizationCreateClient from './RealizationCreate/RealizationCreateClient.vue';
import { useSalesStore } from '@/Domains/StockDetails/Stores/Realization/realizationSalesStore';
import { useClientSearchStore } from '@/Domains/StockDetails/Stores/Client/clientsStore';
import {
  SALE_TYPES,
  SALE_TYPE_DISPLAY_NAMES,
} from '@/Domains/StockDetails/Constants/realizationSaleConstants';
import { useSaleForm } from '@/Domains/StockDetails/Composables/Realization/useRealizationSaleForm';
import { useBuyerSelection } from '@/Domains/StockDetails/Composables/Realization/useRealizationClientSelection';
import { useSaleValidation } from '@/Domains/StockDetails/Composables/Realization/useRealizationSaleValidation';
import { SelectSearchService } from '@/components/ui/Searchbar/SelectSearchService';
import SelectSearchField from '@/components/ui/Searchbar/SelectSearch.vue';
import { formatter } from '@/utils/FormatterService';
import { useRealizationModal } from '@/Domains/StockDetails/Composables/Realization/useRealizationModal';
import PriceField from '@/Domains/StockDetails/Components/Realization/PriceField.vue';

const { modalState, closeCreateDialog, closeEditDialog } = useRealizationModal();

const salesStore = useSalesStore();

const {
  showFormDialog,
  selectedSaleType,
  currentFormType,
  isEditMode,
  formRef,
  formValid,
  openEditSaleDialog: openEditSaleDialogComposable,
  proceedWithSaleCreation,
  closeFormDialog,
  saveSale: saveSaleComposable,
  confirmSale: confirmSaleComposable,
} = useSaleForm();

const {
  searchedBuyerName,
  onBuyerSelected,
  onBuyerSearchClear,
  hasValidClient,
  showCreateClientDialog,
} = useBuyerSelection();

// Новое состояние для переключения между формами
const isCreatingClient = ref(false);

// Ref для компонента создания клиента
const createClientRef = ref(null);

// Computed для проверки возможности создания клиента
const canCreateClient = computed(() => {
  // Проверяем через ref дочернего компонента
  if (createClientRef.value) {
    return createClientRef.value.canSave;
  }
  return false;
});

// Computed для проверки процесса создания клиента
const isClientCreating = computed(() => {
  const clientSearchStore = useClientSearchStore();
  return clientSearchStore.isClientCreating || 
         clientSearchStore.isIndividualClientCreating || 
         clientSearchStore.isNonResidentClientCreating;
});

const {
  requiredRules,
  innValidationRules,
  buyerValidationRules,
  sourceCommentValidationRules,
  contractValidationRules,
  projectNumberValidationRules,
} = useSaleValidation();

const isPriceValid = ref(false);

const onPriceUpdate = (value: number | null) => {
  salesStore.generalForm.realizationPrice = value;
};

const onPriceValidationChange = (isValid: boolean, value: number | null) => {
  isPriceValid.value = isValid;
};

const { proxy } = getCurrentInstance();
const route = proxy.$route;

const { isEnabled } = useFeatures();
const isEditModeEnabled = isEnabled('EDIT_MODE').value;
const operationResolver = ref<((value: boolean) => void) | null>(null);

const store = useCharacteristicsStore();

const isDataLoaded = ref(false);

const loadRequiredData = async () => {
  if (isDataLoaded.value) return;

  try {
    await Promise.all([
      salesStore.loadSaleInitiators(),
      salesStore.loadClientManagers(),
      salesStore.loadGroupManagers(),
      salesStore.loadSources(),
    ]);

    isDataLoaded.value = true;
  } catch (error) {
    console.error('Ошибка загрузки данных:', error);
  }
};

const onBuyerCreatedFromDialog = createdBuyer => {
  onBuyerSelected(createdBuyer);
  isCreatingClient.value = false;
};

const openCreateDialog = async (type: string): Promise<boolean> => {
  return new Promise(async resolve => {
    await loadRequiredData();

    salesStore.resetForms();
    selectedSaleType.value = type;
    operationResolver.value = resolve;
    proceedWithSaleCreation();
  });
};

const getFormattedDate = (dateString: string | null): string => {
  return formatter.formatDate(dateString, false, '');
};

const onCreateClientCancel = () => {
  const clientSearchStore = useClientSearchStore();
  clientSearchStore.clearInnSearch();
  
  isCreatingClient.value = false;
};

const triggerClientCreation = () => {
  // Вызываем метод saveBuyer из дочернего компонента
  if (createClientRef.value && createClientRef.value.saveBuyer) {
    createClientRef.value.saveBuyer();
  }
};

const userSelectSearchService = new SelectSearchService([
  'saleInitiator',
  'clientManager',
  'groupManager',
  'initiator',
]);
const userSearchValues = userSelectSearchService.getSearchValues();

provide('searchService', userSelectSearchService);
provide('searchValues', userSearchValues);

const getFilteredItems = (filterName: string, items: any[]) => {
  const searchQuery = userSearchValues[filterName]?.toLowerCase() || '';

  if (!searchQuery) return items;

  return items.filter(item => {
    const itemText = (item.text || '').toLowerCase();
    return itemText.includes(searchQuery);
  });
};

const saleTypes = SALE_TYPES;

const dateMenu = ref(false);

const clearDate = () => {
  salesStore.generalForm.realizationDate = '';
  dateMenu.value = false;
};

const openCreateClientDialog = () => {
  const clientSearchStore = useClientSearchStore();
  if (salesStore.generalForm.buyerInn) {
    clientSearchStore.searchedInnForAutofill = salesStore.generalForm.buyerInn;
  }
  clientSearchStore.clearInnSearch();

  isCreatingClient.value = true;
};

const itemId = computed(() => (route.query.uid as string) || '');

const getSaleTypeDisplayName = (typeCode: string): string => {
  return SALE_TYPE_DISPLAY_NAMES[typeCode as keyof typeof SALE_TYPE_DISPLAY_NAMES] || typeCode;
};

const getGroupLeaderDisplayName = (): string => {
  if (!salesStore.leaseForm.clientManager) {
    return '';
  }

  const selectedManager = salesStore.clientManagers.find(
      manager => manager.id === salesStore.leaseForm.clientManager
  );
  return selectedManager?.groupLeader?.employee_display || 'Руководитель не назначен';
};

const openEditSaleDialog = async (): Promise<boolean> => {
  return new Promise(async resolve => {
    try {
      await loadRequiredData();

      searchedBuyerName.value = '';
      onBuyerSearchClear();
      operationResolver.value = resolve;
      await openEditSaleDialogComposable(itemId.value);
    } catch (error) {
      resolve(false);
    }
  });
};

const handleCloseFormDialog = () => {
  if (operationResolver.value) {
    operationResolver.value(false);
    operationResolver.value = null;
  }

  if (modalState.isCreateDialogOpen) {
    closeCreateDialog(false);
  }
  if (modalState.isEditDialogOpen) {
    closeEditDialog(false);
  }

  closeFormDialog();
};

const saveSale = async () => {
  try {
    const result = await saveSaleComposable(itemId.value, hasValidClient(), modalState.shouldUpdateStatus);

    if (operationResolver.value) {
      operationResolver.value(result);
      operationResolver.value = null;
    }

    if (modalState.isCreateDialogOpen) {
      closeCreateDialog(result);
    }
  } catch (error) {
    if (operationResolver.value) {
      operationResolver.value(false);
      operationResolver.value = null;
    }

    if (modalState.isCreateDialogOpen) {
      closeCreateDialog(false);
    }
  }
};

const handleLeaseInitiatorClear = () => {
  salesStore.leaseForm.initiator = null;
  userSelectSearchService.clearSearch('initiator');
};

const handleMoneyInitiatorClear = () => {
  salesStore.moneyForm.initiator = null;
  userSelectSearchService.clearSearch('initiator');
};

const handleClientManagerClear = () => {
  salesStore.leaseForm.clientManager = null;
  salesStore.leaseForm.groupManager = null;
  userSelectSearchService.clearSearch('clientManager');
};

const confirmSale = async () => {
  try {
    const result = await confirmSaleComposable(itemId.value);
    if (operationResolver.value) {
      operationResolver.value(result);
      operationResolver.value = null;
    }

    if (modalState.isEditDialogOpen) {
      closeEditDialog(result);
    }
  } catch (error) {
    if (operationResolver.value) {
      operationResolver.value(false);
      operationResolver.value = null;
    }

    if (modalState.isEditDialogOpen) {
      closeEditDialog(false);
    }
  }
};

watch(
    () => salesStore.leaseForm.clientManager,
    newClientManagerUid => {
      if (newClientManagerUid) {
        const selectedManager = salesStore.clientManagers.find(
            manager => manager.id === newClientManagerUid
        );

        if (selectedManager?.groupLeader?.uid) {
          salesStore.leaseForm.groupManager = selectedManager.groupLeader.uid;
        } else {
          salesStore.leaseForm.groupManager = null;
        }
      } else {
        salesStore.leaseForm.groupManager = null;
      }
    }
);

watch(
    () => showFormDialog.value,
    newValue => {
      if (!newValue) {
        showCreateClientDialog.value = false;
        isCreatingClient.value = false;
      }
    }
);

watch(
    () => modalState.isCreateDialogOpen,
    newValue => {
      if (newValue && modalState.createSaleType) {
        openCreateDialog(modalState.createSaleType);
      }
    }
);

watch(
    () => modalState.isEditDialogOpen,
    newValue => {
      if (newValue) {
        openEditSaleDialog();
      }
    }
);

const formResetKey = ref(0);

watch(() => showFormDialog.value, (newValue) => {
  if (newValue) {
    formResetKey.value++; 
  }
});

// Сброс состояния при возврате к основной форме
watch(() => isCreatingClient.value, (newValue) => {
  if (!newValue) {
    showCreateClientDialog.value = false;
  }
});
</script>

<style lang="sass" scoped>
@import 'styles/realization.sass'

.form-section
  border: 1px solid #e0e0e0
  box-shadow: -1px 1px 4px 0px rgba(34, 60, 80, 0.2)
  padding: 16px
  border-radius: 4px
  margin-bottom: 16px

.section-label
  font-size: .9rem
  font-weight: 600
  color: #424242
  margin-bottom: 12px

.field-label
  font-size: 13px
  font-weight: 500
  color: #616161
  display: block
  margin-bottom: 6px

.required
  color: #d32f2f
  margin-left: 2px

.dialog-header
  background-color: #f5f5f5 !important

.dialog-actions
  background-color: #f5f5f5 !important

</style>