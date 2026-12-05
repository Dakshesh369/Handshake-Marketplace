import { Link } from 'react-router-dom';
import { Compass, FileQuestion } from 'lucide-react';
import { buttonClasses, Card } from '../components/ui';

export function NotFoundPage() {
  return (
    <div className="container-handshake py-16">
      <Card className="mx-auto max-w-xl p-8 text-center sm:p-10">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-paper-100 text-ink-500">
          <FileQuestion aria-hidden="true" size={30} />
        </span>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">
          404
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.02em] text-navy-900">
          This page went quiet
        </h1>
        <p className="mt-3 text-sm leading-6 text-ink-600">
          The link may be broken, or the page may have moved. The marketplace is still open.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          <Link to="/" className={buttonClasses({})}>
            Go home
          </Link>
          <Link to="/projects" className={buttonClasses({ variant: 'secondary' })}>
            <Compass aria-hidden="true" size={15} />
            Browse projects
          </Link>
        </div>
      </Card>
    </div>
  );
}
