import Link from "next/link";
import AvatarImage from "./avatar-image";
import LogoutBtn from "./logout-btn";

export default function ProfilDropdown({
  dbUser,
  user,
  userMenus = [],
  logoutBtn = null,
}) {
  return (
    <div className="dropdown dropdown-end">
      <div
        tabIndex={0}
        role="button"
        className="btn btn-ghost btn-circle avatar"
      >
        <div className="w-10 rounded-full flex items-center justify-center">
          <AvatarImage
            src={dbUser?.photo_url}
            alt={dbUser?.name || user?.id}
            size={32}
            priority={true}
          />
        </div>
      </div>

      <ul
        tabIndex={-1}
        className="menu dropdown-content bg-base-100 rounded-box z-1 mt-3 w-52 p-2 shadow text-base-content"
      >
        <li className="font-bold sm:hidden block px-3 my-5">
          {dbUser?.name || user?.id}
        </li>

        {userMenus.map((menu, index) => (
          <li key={index}>
            <Link href={menu.href}>
              <span className="is-drawer-close:hidden">{menu.title}</span>
            </Link>
          </li>
        ))}

        <li>{logoutBtn}</li>
      </ul>
    </div>
  );
}
