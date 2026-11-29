import { BusinessHour, BusinessType } from '@/redux/api/provider/types';

export interface BusinessCalendarProps {
  providerId: string;
  /** Weekly hours, used as the default schedule when a date has no override. */
  businessHours: BusinessHour[];
  /** Store businesses show that date's orders; service businesses show bookings. */
  businessType?: BusinessType;
  /** "View all ›" in the day panel — e.g. open the Bookings/Orders tab. Hidden when omitted. */
  onViewAll?: () => void;
  /** "Set hours" in the default-hours notice — e.g. open the Hours tab. Button hidden when omitted. */
  onSetHours?: () => void;
}
