import Link from 'next/link';
import { Icon } from '@/components/icons';

export default function NotFound() {
  return (
    <div className="empty" style={{ minHeight: 320, justifyContent: 'center' }}>
      <Icon name="globe" size={30} />
      <h3>Dispatch Not Found</h3>
      <p>The requested dossier or route is outside the active Meridian Brief index.</p>
      <Link className="btn primary mt-2" href="/">Return to Command Desk</Link>
    </div>
  );
}
