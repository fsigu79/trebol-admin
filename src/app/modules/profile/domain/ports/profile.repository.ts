import { Profile, ProfileChanges } from '../models/profile';

/** Port to the backend's own-profile routes (/profile). */
export abstract class ProfileRepository {
  abstract get(): Promise<Profile>;
  abstract update(changes: ProfileChanges): Promise<Profile>;
  /** The backend ends every session of the user, this one included. */
  abstract changePassword(currentPassword: string, newPassword: string): Promise<void>;
}
