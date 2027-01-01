const prefix = 'omni-box-';

export const storage = {
  shell: `${prefix}shell`,
  engines: `${prefix}engines`,
  database: `${prefix}db`,
  directory: `${prefix}results`,
  settings: `${prefix}settings`,
} as const;
