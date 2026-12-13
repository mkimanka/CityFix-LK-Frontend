// Field engineers and crews scoped by department (RDA, NWSDB, CEB, CMC)

export const DEPARTMENT_CREWS_DATA = {
  RDA: {
    totalEngineers: 18,
    totalCrews: 6,
    availableNow: 11,
    summary: {
      available: 11,
      onTask: 6,
      offDuty: 1,
    },
    defaultCrew: 'R-14',
    defaultRegion: 'Kotte',
    engineers: [
      {
        id: 'eng-1',
        name: 'Sunil Perera',
        initials: 'SP',
        avatarBg: 'bg-[#2563eb]',
        crew: 'R-14',
        status: 'Available',
        tasks: 1,
        phone: '077 123 4567',
        region: 'Kotte',
      },
      {
        id: 'eng-2',
        name: 'Anura Silva',
        initials: 'AS',
        avatarBg: 'bg-[#7c3aed]',
        crew: 'R-09',
        status: 'Available',
        tasks: 0,
        phone: '071 234 5678',
        region: 'Malabe',
      },
      {
        id: 'eng-3',
        name: 'Dilan Jayasuriya',
        initials: 'DJ',
        avatarBg: 'bg-[#d97706]',
        crew: 'R-03',
        status: 'On task',
        tasks: 3,
        phone: '076 345 6789',
        region: 'Nawala',
      },
      {
        id: 'eng-4',
        name: 'Nadeesha Kumari',
        initials: 'NK',
        avatarBg: 'bg-[#0d9488]',
        crew: 'R-11',
        status: 'On task',
        tasks: 2,
        phone: '070 456 7890',
        region: 'Battaramulla',
      },
      {
        id: 'eng-5',
        name: 'Ruwan Bandara',
        initials: 'RB',
        avatarBg: 'bg-[#475569]',
        crew: 'R-05',
        status: 'Off duty',
        tasks: 0,
        phone: '075 567 8901',
        region: 'Nugegoda',
      },
    ],
  },

  NWSDB: {
    totalEngineers: 14,
    totalCrews: 4,
    availableNow: 8,
    summary: {
      available: 8,
      onTask: 5,
      offDuty: 1,
    },
    defaultCrew: 'W-07',
    defaultRegion: 'Kotte',
    engineers: [
      {
        id: 'eng-w1',
        name: 'Ruwan Silva',
        initials: 'RS',
        avatarBg: 'bg-[#2563eb]',
        crew: 'W-07',
        status: 'Available',
        tasks: 1,
        phone: '077 234 5678',
        region: 'Kotte',
      },
      {
        id: 'eng-w2',
        name: 'Chaminda Dias',
        initials: 'CD',
        avatarBg: 'bg-[#7c3aed]',
        crew: 'W-02',
        status: 'On task',
        tasks: 2,
        phone: '071 345 6789',
        region: 'Nugegoda',
      },
      {
        id: 'eng-w3',
        name: 'Mahesh Wickramasinghe',
        initials: 'MW',
        avatarBg: 'bg-[#0d9488]',
        crew: 'W-04',
        status: 'Available',
        tasks: 0,
        phone: '076 456 7890',
        region: 'Colombo East',
      },
    ],
  },

  CEB: {
    totalEngineers: 12,
    totalCrews: 4,
    availableNow: 7,
    summary: {
      available: 7,
      onTask: 4,
      offDuty: 1,
    },
    defaultCrew: 'E-11',
    defaultRegion: 'Nugegoda',
    engineers: [
      {
        id: 'eng-e1',
        name: 'Kamal Jayasinghe',
        initials: 'KJ',
        avatarBg: 'bg-[#2563eb]',
        crew: 'E-11',
        status: 'Available',
        tasks: 1,
        phone: '077 345 6789',
        region: 'Nugegoda',
      },
      {
        id: 'eng-e2',
        name: 'Pradeep Alwis',
        initials: 'PA',
        avatarBg: 'bg-[#d97706]',
        crew: 'E-05',
        status: 'On task',
        tasks: 2,
        phone: '071 456 7890',
        region: 'Kotte',
      },
    ],
  },

  CMC: {
    totalEngineers: 16,
    totalCrews: 5,
    availableNow: 9,
    summary: {
      available: 9,
      onTask: 6,
      offDuty: 1,
    },
    defaultCrew: 'M-03',
    defaultRegion: 'Kotte',
    engineers: [
      {
        id: 'eng-m1',
        name: 'Dinesh Fernando',
        initials: 'DF',
        avatarBg: 'bg-[#2563eb]',
        crew: 'M-03',
        status: 'Available',
        tasks: 1,
        phone: '077 456 7890',
        region: 'Kotte',
      },
      {
        id: 'eng-m2',
        name: 'Lalith Kumara',
        initials: 'LK',
        avatarBg: 'bg-[#0d9488]',
        crew: 'M-01',
        status: 'On task',
        tasks: 3,
        phone: '076 567 8901',
        region: 'Borella',
      },
    ],
  },
}

const STATUS_KEY_PREFIX = 'cityfix_engineer_status_'

export function getSyncedEngineerStatus(deptId = 'RDA') {
  try {
    return localStorage.getItem(`${STATUS_KEY_PREFIX}${deptId}`)
  } catch {
    return null
  }
}

export function setSyncedEngineerStatus(deptId = 'RDA', status) {
  try {
    localStorage.setItem(`${STATUS_KEY_PREFIX}${deptId}`, status)
  } catch {
    // Ignore storage errors
  }
}
