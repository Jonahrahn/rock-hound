import type { AccessLevel } from '../types'

export const ACCESS_SHORT: Record<AccessLevel, string> = {
  public: 'Public',
  fee: 'Fee',
  permit: 'Permit',
  private: 'Private',
  unknown: 'Access?',
}

export const ACCESS_LONG: Record<AccessLevel, string> = {
  public: 'Public land',
  fee: 'Fee dig / park',
  permit: 'Permit required',
  private: 'Private / event only',
  unknown: 'Access unknown',
}
