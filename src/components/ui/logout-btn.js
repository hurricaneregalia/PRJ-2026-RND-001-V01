"use client";

import { useRef, useTransition } from "react";

export default function LogoutBtn({ logout, label = "Logout" }) {
  const dialogRef = useRef(null);
  const pendingRef = useRef(false);
  const [isPending, startTransition] = useTransition();

  function openModal() {
    if (isPending || pendingRef.current) return;
    dialogRef.current?.showModal();
  }

  function closeModal() {
    dialogRef.current?.close();
  }

  function handleConfirm(event) {
    event.preventDefault();

    if (isPending || pendingRef.current) return;

    pendingRef.current = true;

    startTransition(async () => {
      try {
        await logout();
      } finally {
        pendingRef.current = false;
      }
    });
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost"
        onClick={openModal}
        disabled={isPending}
      >
        {label}
      </button>

      <dialog
        ref={dialogRef}
        className="modal"
        aria-labelledby="logout-confirmation-title"
      >
        <div className="modal-box">
          <h3 id="logout-confirmation-title" className="text-lg font-bold">
            Apakah Anda yakin ingin logout?
          </h3>

          <div className="modal-action">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={closeModal}
              disabled={isPending}
            >
              Batal
            </button>

            <form method="dialog" onSubmit={handleConfirm}>
              <button
                type="submit"
                className="btn btn-error"
                disabled={isPending || pendingRef.current}
                aria-busy={isPending}
              >
                Ya, Logout
              </button>
            </form>
          </div>
        </div>

        <form method="dialog" className="modal-backdrop">
          <button type="submit" aria-label="Tutup modal">
            close
          </button>
        </form>
      </dialog>
    </>
  );
}
