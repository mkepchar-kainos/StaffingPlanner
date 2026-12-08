"use client";

export function ConfirmDelete({ action, id, message, label = "Delete" }: { action: (fd: FormData) => void | Promise<void>; id: string; message: string; label?: string }) {
  return (
    <form action={action} onSubmit={(e) => { if (!confirm(message)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="btn-danger">{label}</button>
    </form>
  );
}
