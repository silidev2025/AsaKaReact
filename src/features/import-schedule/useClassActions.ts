// What the buttons on a class card do, shared by the Import result and
// My schedule windows:
//   Show on map ............ shows the room like a search result
//   Report missing room .... opens the report window, which comes back
//                            here when done (modalStore's "returnTo")

import { useModalStore, type ModalType } from "../../store/modalStore";
import { useQueryStore } from "../../store/queryStore";

export function useClassActions(thisWindow: ModalType) {
  const openModal = useModalStore((state) => state.openModal);
  const closeModal = useModalStore((state) => state.closeModal);
  const selectResult = useQueryStore((state) => state.selectResult);

  return {
    showRoom: (roomCode: string) => {
      selectResult({ category: "room", value: roomCode });
      closeModal();
    },
    reportRoom: (roomCode: string) => {
      openModal("reportMissingRoom", { category: "room", value: roomCode }, thisWindow);
    },
  };
}
