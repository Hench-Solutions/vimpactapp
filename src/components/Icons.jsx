/** Stroke icon set — 1.75px, round caps; inherits currentColor. */

function Icon({ size = 18, className, children, title, decorative = true }) {
  return (
    <svg
      className={className ? `icon ${className}` : "icon"}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={!decorative && title ? title : undefined}
    >
      {children}
    </svg>
  );
}

const stroke = {
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export function MenuIcon(props) {
  return (
    <Icon {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" {...stroke} />
    </Icon>
  );
}

export function ChevronDownIcon(props) {
  return (
    <Icon size={14} {...props}>
      <path d="M6 9l6 6 6-6" {...stroke} />
    </Icon>
  );
}

export function EyeIcon(props) {
  return (
    <Icon {...props}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" {...stroke} />
      <circle cx="12" cy="12" r="3" {...stroke} />
    </Icon>
  );
}

export function EyeOffIcon(props) {
  return (
    <Icon {...props}>
      <path d="M3 3l18 18" {...stroke} />
      <path d="M10.6 10.6A3 3 0 0 0 13.4 13.4" {...stroke} />
      <path
        d="M9.9 5.2A10.5 10.5 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-4.1 4.8"
        {...stroke}
      />
      <path
        d="M6.1 6.1A17.4 17.4 0 0 0 2 12s3.5 7 10 7c1.4 0 2.7-.3 3.9-.8"
        {...stroke}
      />
    </Icon>
  );
}

export function ArrowRightIcon(props) {
  return (
    <Icon size={16} {...props}>
      <path d="M5 12h14M13 6l6 6-6 6" {...stroke} />
    </Icon>
  );
}

export function SearchIcon(props) {
  return (
    <Icon {...props}>
      <circle cx="11" cy="11" r="6.5" {...stroke} />
      <path d="M16.5 16.5L21 21" {...stroke} />
    </Icon>
  );
}

export function CheckIcon(props) {
  return (
    <Icon {...props}>
      <path d="M5 12.5l4.5 4.5L19 7" {...stroke} />
    </Icon>
  );
}

export function AlertIcon(props) {
  return (
    <Icon {...props}>
      <path d="M12 3.5L21 20H3L12 3.5z" {...stroke} />
      <path d="M12 10v4.5M12 17.5h.01" {...stroke} />
    </Icon>
  );
}

export function LogoutIcon(props) {
  return (
    <Icon {...props}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" {...stroke} />
      <path d="M16 17l5-5-5-5M21 12H9" {...stroke} />
    </Icon>
  );
}

export function TicketIcon(props) {
  return (
    <Icon {...props}>
      <path
        d="M4 8.5V6.5A1.5 1.5 0 015.5 5h13A1.5 1.5 0 0120 6.5v2a2 2 0 000 4v2a1.5 1.5 0 01-1.5 1.5h-13A1.5 1.5 0 014 14.5v-2a2 2 0 000-4z"
        {...stroke}
      />
      <path d="M9.5 8.5h5M9.5 11.5h3" {...stroke} />
    </Icon>
  );
}

export function UsersIcon(props) {
  return (
    <Icon {...props}>
      <circle cx="9" cy="8.5" r="3" {...stroke} />
      <path d="M3.5 19c.5-3 2.7-4.5 5.5-4.5s5 1.5 5.5 4.5" {...stroke} />
      <path d="M15.5 6a3 3 0 010 5.5M17.5 14.6c1.6.6 2.7 2 3 4.4" {...stroke} />
    </Icon>
  );
}

export function BoxIcon(props) {
  return (
    <Icon {...props}>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" {...stroke} />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9" {...stroke} />
    </Icon>
  );
}

export function TagIcon(props) {
  return (
    <Icon {...props}>
      <path
        d="M4 12.2V5.5A1.5 1.5 0 015.5 4h6.7a1.5 1.5 0 011.06.44l6.3 6.3a1.5 1.5 0 010 2.12l-6.7 6.7a1.5 1.5 0 01-2.12 0l-6.3-6.3A1.5 1.5 0 014 12.2z"
        {...stroke}
      />
      <circle cx="8.5" cy="8.5" r="1.2" {...stroke} />
    </Icon>
  );
}

export function UploadIcon(props) {
  return (
    <Icon {...props}>
      <path d="M12 15.5V5M8 8.8L12 4.8l4 4" {...stroke} />
      <path
        d="M4.5 15v3a1.5 1.5 0 001.5 1.5h12a1.5 1.5 0 001.5-1.5v-3"
        {...stroke}
      />
    </Icon>
  );
}

export function ChartIcon(props) {
  return (
    <Icon {...props}>
      <path d="M4.5 4.5v15h15" {...stroke} />
      <path d="M8.5 15.5v-4M12.5 15.5v-7M16.5 15.5v-5" {...stroke} />
    </Icon>
  );
}

export function PlusIcon(props) {
  return (
    <Icon size={16} {...props}>
      <path d="M12 5v14M5 12h14" {...stroke} />
    </Icon>
  );
}

export function EditIcon(props) {
  return (
    <Icon size={16} {...props}>
      <path d="M4 20l1-4L16 5l3 3L8 19l-4 1zM14 7l3 3" {...stroke} />
    </Icon>
  );
}

export function TrashIcon(props) {
  return (
    <Icon size={16} {...props}>
      <path
        d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5"
        {...stroke}
      />
    </Icon>
  );
}
