import { ContactPage, ContactPageContent } from '../models/contact-page';

/** Port to where the "Contact Us" page lives (backend /site/contact). */
export abstract class ContactPageRepository {
  abstract get(): Promise<ContactPage>;
  /** People come back in the same order, the new ones with their id. */
  abstract save(content: ContactPageContent): Promise<ContactPage>;
  abstract uploadBannerImage(image: Blob): Promise<ContactPage>;
  abstract removeBannerImage(): Promise<ContactPage>;
  abstract uploadPhoto(personId: string, image: Blob): Promise<ContactPage>;
  abstract removePhoto(personId: string): Promise<ContactPage>;
}
