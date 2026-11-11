import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '@/constants/routes';

/** Quiet back-to-library control used at the start of every visualizer toolbar. */
const LibraryBackButton = () => {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      onClick={() => navigate(ROUTES.home)}
      className="controller-btn shrink-0"
      aria-label="Back to library"
      title="Back to library"
    >
      <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
    </button>
  );
};

export default LibraryBackButton;
