// Shared by the Users screen and its dialogs.
export const roleName = (roles, key) =>
  roles.find((r) => r.key === key)?.name || key;
/** Guard-app roles sign in with a PIN; office roles need a username and password. */
export const usesGuardApp = (roles, key) =>
  roles.find((r) => r.key === key)?.appType === "guard";

export const EMPTY_FORM = {
  Name: "",
  Mobile: "",
  Role: "",
  GateName: "",
  Designation: "",
  Email: "",
  Username: "",
  Password: "",
  Pin: "",
};
