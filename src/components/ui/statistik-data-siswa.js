import { FaMars, FaUsers, FaVenus } from "react-icons/fa6";

export default function StatistikDataSiswa({
  totalSiswa = 0,
  jumlahLakiLaki = 0,
  jumlahPerempuan = 0,
}) {
  const statistics = [
    {
      title: "Jumlah Siswa",
      value: totalSiswa,
      description: "Seluruh siswa terdaftar",
      icon: FaUsers,
      color: "bg-primary",
      iconColor: "text-primary-content",
    },
    {
      title: "Laki-laki",
      value: jumlahLakiLaki,
      description: "Jumlah siswa laki-laki",
      icon: FaMars,
      color: "bg-info",
      iconColor: "text-info-content",
    },
    {
      title: "Perempuan",
      value: jumlahPerempuan,
      description: "Jumlah siswa laki-laki",
      icon: FaVenus,
      color: "bg-secondary",
      iconColor: "text-secondary-content",
    },
  ];

  return (
    <section className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {statistics.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.title}
              className="flex h-full items-center justify-between gap-2 rounded-2xl bg-base-200 p-4"
            >
              {/* LEFT CONTENT */}
              <div className="flex min-w-0 items-center gap-3">
                {/* ICON */}
                <div
                  className={`flex size-12 shrink-0 items-center justify-center rounded-full ${item.color} ${item.iconColor}`}
                >
                  <Icon size={22} />
                </div>

                {/* TITLE */}
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-base-content">
                    {item.title}
                  </h3>

                  <p className="mt-1 truncate text-xs text-base-content/50">
                    {item.description}
                  </p>
                </div>
              </div>

              {/* VALUE */}
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xl font-bold tabular-nums text-base-content">
                  {item.value}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
