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
