/** Shown by widgets whose data comes from a model recording that has not been added to public/data yet. */
export function PendingRecording() {
  return (
    <div className="not-prose rounded-xl border border-dashed border-fd-border bg-fd-muted/40 p-4 text-sm text-fd-muted-foreground">
      Simulator ini memakai rekaman model asli yang belum ditambahkan. Penjelasan di halaman ini tetap berlaku; angka dan contohnya
      muncul di sini setelah rekamannya tersedia.
    </div>
  );
}
