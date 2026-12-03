export default function FormattedDate({ date }) {
  if (!date) return null;

  // Hindari masalah timezone dengan mem-parsing tanggal secara lokal
  const [year, month, day] = date.split("-").map(Number);

  const parsedDate = new Date(year, month - 1, day);

  const formattedDate = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsedDate);

  return <>{formattedDate}</>;
}
