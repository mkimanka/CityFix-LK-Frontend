// The four authorities. Staff pages read the user's department from AuthContext.
export const DEPARTMENTS = [
  {
    id: 'RDA',
    name: 'RDA, Road Development Authority',
    office: 'RDA Western Province',
    adminName: 'M. Fernando',
    adminInitials: 'MF',
  },
  {
    id: 'NWSDB',
    name: 'NWSDB, Water Supply and Drainage Board',
    office: 'NWSDB Colombo Region',
    adminName: 'R. Wijesinghe',
    adminInitials: 'RW',
  },
  {
    id: 'CEB',
    name: 'CEB, Ceylon Electricity Board',
    office: 'CEB Colombo South',
    adminName: 'A. Bandara',
    adminInitials: 'AB',
  },
  {
    id: 'CMC',
    name: 'Municipal and Urban Councils',
    office: 'Colombo Municipal Council',
    adminName: 'P. Gunasekara',
    adminInitials: 'PG',
  },
]

export const ROLES = [
  { id: 'citizen', label: 'Citizen', home: '/citizen/home', staff: false },
  { id: 'engineer', label: 'Field engineer', home: '/engineer/tasks', staff: true },
  { id: 'office', label: 'Office admin', home: '/office/dashboard', staff: true },
  { id: 'admin', label: 'Super admin', home: '/admin/overview', staff: false },
]

export const getDept = (id) => DEPARTMENTS.find((d) => d.id === id) ?? DEPARTMENTS[0]
export const getRole = (id) => ROLES.find((r) => r.id === id)

export function getUserOffice(user) {
  if (user?.office) return user.office
  const deptId = user?.dept || user?.department || 'RDA'
  if (user?.ward) {
    if (deptId === 'CMC') {
      return user.ward.toLowerCase() === 'kalutara'
        ? 'Kalutara Urban Council'
        : `${user.ward} Municipal Council`
    }
    return `${deptId} ${user.ward} Office`
  }
  return getDept(deptId).office
}

export function getUserInitials(name, fallback = 'CF') {
  if (!name) return fallback
  const parts = String(name).trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return parts[0].slice(0, 2).toUpperCase()
}
