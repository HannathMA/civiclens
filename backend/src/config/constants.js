module.exports = {
  // Hazard categories
  CATEGORIES: [
    'water_leakage',
    'fire',
    'road_accident',
    'electrical_hazard',
    'building_damage',
    'flooding',
    'waste_overflow',
    'gas_leak',
    'tree_fall',
    'pothole',
    'other',
  ],

  // Severity levels
  SEVERITY: {
    LOW: 'low',
    MEDIUM: 'medium',
    HIGH: 'high',
    CRITICAL: 'critical',
  },

  // Report statuses
  STATUS: {
    PENDING: 'pending',
    RECEIVED: 'received',
    IN_PROGRESS: 'in_progress',
    RESOLVED: 'resolved',
    FALSE_REPORT: 'false_report',
    MODERATION: 'moderation',
  },

  // Authority types
  AUTHORITY_TYPES: [
    'fire_force',
    'police',
    'pwd',
    'kseb',
    'water_authority',
    'disaster_management',
  ],

  // Duplicate detection
  DUPLICATE_RADIUS_METERS: 200,
  DUPLICATE_TIME_WINDOW_HOURS: 72,
  DUPLICATE_AUTO_MERGE_THRESHOLD: 0.85,
  DUPLICATE_FLAG_THRESHOLD: 0.65,

  // Trust scoring
  DEFAULT_TRUST_SCORE: 1.0,
  MIN_TRUST_SCORE: 0.0,
  TRUST_PENALTY_FALSE_REPORT: 0.3,
  TRUST_PENALTY_SPAM: 0.1,
  TRUST_BONUS_VERIFIED_REPORT: 0.05,

  // Escalation SLA (minutes)
  ESCALATION_SLA_MINUTES: 2,

  // Safety tips per hazard type
  SAFETY_TIPS: {
    fire: [
      'Evacuate the area immediately — do not use lifts',
      'Call 101 (Fire Force) if not already done',
      'Crawl low under smoke to find fresh air',
      'Do not go back inside for belongings',
    ],
    flooding: [
      'Move to higher ground immediately',
      'Do not walk or drive through flood water',
      'Disconnect electrical appliances',
      'Call Kerala Disaster Management: 1077',
    ],
    electrical_hazard: [
      'Stay at least 10 metres away from downed power lines',
      'Do not touch anyone in contact with electricity',
      'Call KSEB Emergency: 1912',
      'Switch off your main power if safe to do so',
    ],
    gas_leak: [
      'Do not switch on or off any electrical switches',
      'Open all windows and doors',
      'Evacuate the building immediately',
      'Call emergency from outside the building',
    ],
    building_damage: [
      'Evacuate the building immediately',
      'Do not re-enter until declared safe',
      'Watch out for falling debris',
      'Call District Disaster Management Authority',
    ],
    default: [
      'Stay safe and keep a safe distance from the hazard',
      'Do not attempt to handle it yourself',
      'Help is being dispatched',
    ],
  },
};
