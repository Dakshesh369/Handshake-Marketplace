import { useId, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Skill } from '../lib/types';

export function SkillPicker({
  skills,
  value,
  onChange,
  max = 10,
  label = 'Skills',
  hint,
  error,
  compact = false,
}: {
  skills: Skill[];
  value: string[];
  onChange: (skillIds: string[]) => void;
  max?: number;
  label?: string;
  hint?: string;
  error?: string;
  compact?: boolean;
}) {
  const [query, setQuery] = useState('');
  const labelId = useId();
  const selected = useMemo(
    () => value.map((id) => skills.find((skill) => skill.id === id)).filter(Boolean) as Skill[],
    [value, skills],
  );
  const available = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return skills
      .filter((skill) => !value.includes(skill.id))
      .filter((skill) => !normalized || skill.name.toLowerCase().includes(normalized))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [skills, value, query]);

  function toggle(skillId: string) {
    if (value.includes(skillId)) {
      onChange(value.filter((id) => id !== skillId));
      return;
    }
    if (value.length >= max) return;
    onChange([...value, skillId]);
  }

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span id={labelId} className="text-sm font-semibold text-ink-900">
          {label}
        </span>
        <span className="text-[11px] tabular text-ink-500">
          {value.length}/{max} selected
        </span>
      </div>

      {selected.length > 0 ? (
        <div className="mb-2 flex flex-wrap gap-1.5" aria-label="Selected skills">
          {selected.map((skill) => (
            <button
              key={skill.id}
              type="button"
              onClick={() => toggle(skill.id)}
              className="inline-flex items-center gap-1 rounded-full border border-teal-500 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700 transition hover:border-teal-600 hover:bg-teal-100"
              aria-label={`Remove ${skill.name}`}
            >
              {skill.name}
              <X aria-hidden="true" size={12} />
            </button>
          ))}
        </div>
      ) : null}

      <div
        role="group"
        aria-labelledby={labelId}
        className={`rounded-xl border bg-white p-2 ${
          error ? 'border-rose-500' : 'border-paper-200'
        }`}
      >
        {skills.length > 6 ? (
          <div className="relative mb-2">
            <Search
              aria-hidden="true"
              size={14}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-500"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search skills…"
              aria-label={`Search ${label.toLowerCase()}`}
              className="h-9 w-full rounded-lg border-0 bg-paper-50 pl-8 pr-3 text-xs text-ink-900 placeholder:text-ink-500 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
            />
          </div>
        ) : null}
        <div
          className={`flex flex-wrap gap-1.5 overflow-y-auto pr-1 ${
            compact ? 'max-h-28' : 'max-h-40'
          }`}
        >
          {available.length === 0 ? (
            <p className="px-1 py-2 text-xs text-ink-500">
              {query ? 'No skills match that search.' : 'All matching skills are selected.'}
            </p>
          ) : (
            available.map((skill) => {
              const disabled = value.length >= max;
              return (
                <button
                  key={skill.id}
                  type="button"
                  onClick={() => toggle(skill.id)}
                  disabled={disabled}
                  className="rounded-full border border-transparent bg-paper-100 px-2.5 py-1 text-xs font-medium text-ink-600 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {skill.name}
                </button>
              );
            })
          )}
        </div>
      </div>
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-ink-500">{hint}</p>
      ) : null}
    </div>
  );
}
