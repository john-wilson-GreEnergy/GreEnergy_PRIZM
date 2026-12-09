/** LAN operator command families. Maintenance routes are intentionally separate. */
export function operatorOnlyWorkspacePath(method: string, path: string): boolean {
  const value = path.toLowerCase().replace(/\/+$/, "");
  return (method.toUpperCase() !== "GET" &&
    /^\/api\/local\/(?:strings\/rotation|pcs\/rotation|strings\/contactors|ems-apps\/(?:power-control|enabled-status))(?:\/|$)/.test(value))
    || /^\/(?:turtle\/)?tools\/controls\/(?:bms|ems)\/array\/[^/]+\/(?:string\/[^/]+\/)?contactors\//.test(value);
}
