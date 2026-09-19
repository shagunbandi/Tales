import { Button, Modal, ModalBody, ModalFooter, ModalHeader } from "flowbite-react";

// One confirmation dialog for every destructive action.
// Flowbite's `dismissible` gives Escape + backdrop close, focus trap and dialog semantics.
export default function ConfirmModal({
  show,
  title,
  body,
  confirmLabel = "Confirm",
  confirmColor = "red",
  onConfirm,
  onCancel,
  testId = "confirm-modal",
}) {
  if (!show) return null;

  return (
    <Modal show dismissible onClose={onCancel} size="md" data-testid={testId}>
      <ModalHeader>{title}</ModalHeader>
      <ModalBody>
        <div className="space-y-3 text-sm text-gray-600 dark:text-gray-300">{body}</div>
      </ModalBody>
      <ModalFooter className="justify-end">
        <Button color="gray" onClick={onCancel} data-testid="confirm-cancel-button">
          Cancel
        </Button>
        <Button color={confirmColor} onClick={onConfirm} data-testid="confirm-accept-button">
          {confirmLabel}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
