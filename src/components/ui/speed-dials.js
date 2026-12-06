import Link from "next/link";
import { BiMenu } from "react-icons/bi";

export default function SpeedDials({ menus = [], secondaryMenus = [] }) {
  return (
    <div className="lg:hidden block">
      <div className="fab">
        <div
          tabIndex={0}
          role="button"
          className="btn btn-lg btn-circle btn-primary"
        >
          <BiMenu />
        </div>

        <div className="fab-close">
          Close <span className="btn btn-circle btn-lg btn-error">✕</span>
        </div>

        {menus.map((menu, index) => (
          <div key={index}>
            <Link
              href={menu.href}
              className="btn cursor-pointer bg-primary text-primary-content border-none"
              data-tip={menu.title}
            >
              <span className="is-drawer-close:hidden">{menu.title}</span>
              <span>{menu.icon}</span>
            </Link>
          </div>
        ))}

        <hr className="my-2.5" />

        {secondaryMenus.map((menu, index) => (
          <div key={index}>
            <Link
              href={menu.href}
              className="btn cursor-pointer bg-primary text-primary-content border-none"
              data-tip={menu.title}
            >
              <span className="is-drawer-close:hidden">{menu.title}</span>
              <span>{menu.icon}</span>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
