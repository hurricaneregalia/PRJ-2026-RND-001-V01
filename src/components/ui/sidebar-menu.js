import Link from "next/link";

export default function SidebarMenu({ menus = [] }) {
  return (
    <ul className="menu w-full grow grid-cols-1 gap-1">
      {menus.map((menu, index) => (
        <li key={index}>
          <Link
            href={menu.href}
            className="is-drawer-close:tooltip group is-drawer-close:tooltip-right bg-base-100 py-3 hover:bg-primary hover:text-primary-content flex items-center gap-2"
            data-tip={menu.title}
          >
            <span className=" opacity-50 group-hover:opacity-100 text-2xl">
              {menu.icon}
            </span>

            <span className="is-drawer-close:hidden">{menu.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
