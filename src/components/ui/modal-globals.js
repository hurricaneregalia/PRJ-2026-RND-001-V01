"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

function useMounted() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

const MODAL_TYPES = {
  default: "bg-base-200 text-base-content",
  info: "bg-info text-info-content",
  success: "bg-success text-success-content",
  warning: "bg-warning text-warning-content",
  error: "bg-error text-error-content",
};

export default function ModalGlobals({
  id,
  title = "This is sample title",
  contentText = "loem ispum dolores sitamae gargantuar adlipsing leti contruksctador",
  btnText = "Open Modal",
  modalType = "default",
  children = null,
  open,
  onOpenChange,
  showTrigger = true,
  triggerClassName = "btn",
  closeOnBackdrop = true,
  actions = null,
  cancelLabel = "",
  confirmLabel = "",
  onCancel,
  onConfirm,
  closeOnConfirm = true,
  className = "",
}) {
  const dialogRef = useRef(null);
  const mounted = useMounted();
  const uniqueId = useId();
  const dialogId = id || `modal-${uniqueId.replace(/:/g, "")}`;
  const titleId = `${dialogId}-title`;
  const isControlled = open !== undefined;
  const variantClass = MODAL_TYPES[modalType] || MODAL_TYPES.default;
  const hasActions =
    Boolean(actions) || Boolean(cancelLabel) || Boolean(confirmLabel);

  useEffect(() => {
    if (!isControlled) {
      return;
    }

    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [isControlled, mounted, open]);

  const closeModal = () => {
    const dialog = dialogRef.current;

    if (dialog?.open) {
      dialog.close();
    }
  };

  const handleOpen = () => {
    if (isControlled) {
      onOpenChange?.(true);
      return;
    }

    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  const handleClose = () => {
    onOpenChange?.(false);
  };

  const handleCancel = () => {
    onCancel?.();
    closeModal();
  };

  const handleConfirm = () => {
    onConfirm?.();

    if (closeOnConfirm) {
      closeModal();
    }
  };

  const dialog = (
    <dialog
      ref={dialogRef}
      id={dialogId}
      className="modal"
      aria-labelledby={titleId}
      onClose={handleClose}
    >
      <div
        className={`modal-box max-h-[90vh] overflow-y-auto p-0 ${className}`}
      >
        <div className={`relative px-4 py-3 pr-14 ${variantClass}`}>
          <h3 id={titleId} className="text-lg font-bold">
            {title}
          </h3>

          <button
            type="button"
            className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2 hover:btn-error"
            onClick={closeModal}
            aria-label="Tutup modal"
          >
            ✕
          </button>
        </div>

        <div className="p-4">
          {children !== null && children !== undefined ? (
            children
          ) : (
            <p>{contentText}</p>
          )}
        </div>

        {hasActions && (
          <div className="flex flex-wrap items-center justify-end gap-2 px-4 pb-4">
            {cancelLabel && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleCancel}
              >
                {cancelLabel}
              </button>
            )}

            {actions}

            {confirmLabel && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirm}
              >
                {confirmLabel}
              </button>
            )}
          </div>
        )}
      </div>

      {closeOnBackdrop && (
        <form method="dialog" className="modal-backdrop">
          <button aria-label="Tutup modal">close</button>
        </form>
      )}
    </dialog>
  );

  return (
    <>
      {showTrigger && (
        <button
          type="button"
          className={triggerClassName}
          onClick={handleOpen}
          aria-haspopup="dialog"
          aria-controls={dialogId}
        >
          {btnText}
        </button>
      )}

      {mounted ? createPortal(dialog, document.body) : null}
    </>
  );
}
