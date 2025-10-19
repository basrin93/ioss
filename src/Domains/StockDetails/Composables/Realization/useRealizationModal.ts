import { reactive, readonly } from 'vue';

interface ModalState {
  isCreateDialogOpen: boolean;
  isEditDialogOpen: boolean;
  createSaleType: any | null;
  editSaleData: any | null;
  createPromiseResolve: ((result: boolean) => void) | null;
  editPromiseResolve: ((result: boolean) => void) | null;
  shouldUpdateStatus: boolean;
}

const modalState = reactive<ModalState>({
  isCreateDialogOpen: false,
  isEditDialogOpen: false,
  createSaleType: null,
  editSaleData: null,
  createPromiseResolve: null,
  editPromiseResolve: null,
  shouldUpdateStatus: true,
});

export function useRealizationModal() {
  const openCreateSale = (
    type: any,
    shouldUpdateStatus: boolean = true
  ): Promise<boolean> => {
    return new Promise(resolve => {
      modalState.createSaleType = type;
      modalState.createPromiseResolve = resolve;
      modalState.shouldUpdateStatus = shouldUpdateStatus; 
      modalState.isCreateDialogOpen = true;
    });
  };

  const openEditSale = (
    data?: any,
    shouldUpdateStatus: boolean = true
  ): Promise<boolean> => {
    return new Promise(resolve => {
      modalState.editSaleData = data;
      modalState.editPromiseResolve = resolve;
      modalState.shouldUpdateStatus = shouldUpdateStatus; 
      modalState.isEditDialogOpen = true;
    });
  };

  const closeCreateDialog = (result: boolean = false) => {
    modalState.isCreateDialogOpen = false;
    if (modalState.createPromiseResolve) {
      modalState.createPromiseResolve(result);
      modalState.createPromiseResolve = null;
      modalState.shouldUpdateStatus = true;
    }
    modalState.createSaleType = null;
  };

  const closeEditDialog = (result: boolean = false) => {
    modalState.isEditDialogOpen = false;
    if (modalState.editPromiseResolve) {
      modalState.editPromiseResolve(result);
      modalState.editPromiseResolve = null;
    }
    modalState.editSaleData = null;
    modalState.shouldUpdateStatus = true;
  };

  return {
    openCreateSale,
    openEditSale,

    modalState: readonly(modalState),
    closeCreateDialog,
    closeEditDialog,
  };
}
