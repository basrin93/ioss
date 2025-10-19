import { ref } from 'vue';
import { useSalesStore } from '@/Domains/StockDetails/Stores/Realization/realizationSalesStore';
import { useCharacteristicsStore } from '@/Domains/StockDetails/Stores/characteristics';
import { useStockStore } from '@/Domains/Stock/Stores/stockStore';
import { SALE_TYPES } from '@/Domains/StockDetails/Constants/realizationSaleConstants';
import NotificationService from '@/components/notifications/NotificationService';

export function useSaleForm() {
  const salesStore = useSalesStore();
  const characteristicsStore = useCharacteristicsStore();
  const stockStore = useStockStore();

  // Состояния формы
  const showSaleTypeDialog = ref(false);
  const showFormDialog = ref(false);
  const selectedSaleType = ref('');
  const currentFormType = ref(SALE_TYPES.MONEY_REALIZATION);
  const isEditMode = ref(false);
  const formRef = ref(null);
  const formValid = ref(false);

  const STATUS_MAP = {
    [SALE_TYPES.MONEY_REALIZATION]: 'Реализован в деньги',
    [SALE_TYPES.LEASING_TRANSFER]: 'Передан в лизинг',
  } as const;


  const getStatusForSaleType = (saleType: string): string => {
    return STATUS_MAP[saleType] || '';
  };

  const updateStatusAfterSale = async (saleType: string): Promise<void> => {
    try {
      const newStatusName = getStatusForSaleType(saleType);
      
      if (!newStatusName) {
        console.warn('Неизвестный тип сделки:', saleType);
        return;
      }

      // Обновляем статус
      await characteristicsStore.updateStatusCode(newStatusName);

      // Обновляем данные таблицы
      if (stockStore.isInitialized) {
        await stockStore.refreshWithCurrentState();
        await stockStore.fetchTabs();
      }

      NotificationService.pushSuccess(
        `Статус успешно изменен на "${newStatusName}"`,
        'Статус обновлен'
      );
    } catch (error) {
      console.error('Ошибка обновления статуса:', error);
      NotificationService.pushError(
        'Не удалось автоматически обновить статус',
        'Ошибка обновления статуса'
      );
    }
  };

  const openCreateSaleDialog = () => {
    isEditMode.value = false;
    selectedSaleType.value = '';
    salesStore.resetForms();
    showSaleTypeDialog.value = true;
  };

  const openEditSaleDialog = async (itemId: string) => {
    try {
      await salesStore.loadLatestSaleData(itemId);
      salesStore.fillFormsFromSaleData();

      // Определяем тип формы на основе загруженных данных
      const saleTypeCode = salesStore.saleData.type.code;
      currentFormType.value = 
        saleTypeCode === SALE_TYPES.LEASING_TRANSFER 
          ? SALE_TYPES.LEASING_TRANSFER 
          : SALE_TYPES.MONEY_REALIZATION;

      isEditMode.value = true;
      showFormDialog.value = true;
    } catch (error) {
      NotificationService.pushError(
        `Не удалось загрузить данные сделки: ${error.message}`,
        'Ошибка загрузки'
      );
    }
  };

  const proceedWithSaleCreation = () => {
    showSaleTypeDialog.value = false;
    currentFormType.value = selectedSaleType.value;
    showFormDialog.value = true;
  };

  const closeFormDialog = () => {
    showFormDialog.value = false;
    selectedSaleType.value = '';
    isEditMode.value = false;
  };

  /**
   * Сохраняет новую сделку
   * @param itemId - ID объекта имущества
   * @param hasValidClient - Валиден ли выбранный клиент
   * @param shouldUpdateStatus - Нужно ли обновлять статус (по умолчанию true)
   * @returns true при успехе, false при ошибке
   */
  const saveSale = async (
    itemId: string, 
    hasValidClient: boolean, 
    shouldUpdateStatus: boolean = true
  ): Promise<boolean> => {
    if (!formValid.value) {
      return false;
    }

    // Валидация клиента
    if (!hasValidClient) {
      NotificationService.pushWarning(
        'Пожалуйста, выберите покупателя из списка или заполните данные вручную',
        'Внимание'
      );
      return false;
    }

    try {
      if (currentFormType.value === SALE_TYPES.MONEY_REALIZATION) {
        await salesStore.saveMoneySale(itemId);
      } else {
        await salesStore.saveLeaseSale(itemId);
      }

      if (shouldUpdateStatus) {
        await updateStatusAfterSale(currentFormType.value);
      }

      closeFormDialog();
      return true;
    } catch (error) {
      console.error('❌ Ошибка сохранения сделки:', error);
      return false;
    }
  };

  const confirmSale = async (itemId: string): Promise<boolean> => {
    try {
      if (currentFormType.value === SALE_TYPES.MONEY_REALIZATION) {
        await salesStore.confirmMoneySale(itemId);
      } else {
        await salesStore.confirmLeaseSale(itemId);
      }

      closeFormDialog();
      return true;
    } catch (error) {
      console.error('Ошибка подтверждения сделки:', error);
      return false;
    }
  };

  return {
    showSaleTypeDialog,
    showFormDialog,
    selectedSaleType,
    currentFormType,
    isEditMode,
    formRef,
    formValid,

    openCreateSaleDialog,
    openEditSaleDialog,
    proceedWithSaleCreation,
    closeFormDialog,
    saveSale,
    confirmSale,
  };
}