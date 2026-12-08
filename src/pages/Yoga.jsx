import { useState, useMemo } from 'react';
import { Search, Sparkles } from 'lucide-react';
import YogaCard from '../components/YogaCard';
import { YOGA_POSES, YOGA_CATEGORIES } from '../data/yogaInstructions';

export default function Yoga({ completedPosesToday, onSelectPose }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const filteredPoses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return YOGA_POSES.filter((pose) => {
      const matchesCat = selectedCategory === 'All' || pose.category === selectedCategory;
      const matchesQuery =
        !q ||
        pose.name.toLowerCase().includes(q) ||
        pose.sanskritName.toLowerCase().includes(q) ||
        pose.description.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [searchQuery, selectedCategory]);

  return (
    <div className="stack-lg fade-in-up">
      <section className="glass-card stack-md">
        <div className="row-between">
          <div>
            <span className="pill-badge" style={{ color: 'var(--section-yoga)' }}>
              <Sparkles size={12} /> In-App Video Studio
            </span>
            <h1 className="display-title" style={{ marginTop: 6 }}>
              Yoga Library
            </h1>
          </div>
          <span className="pill-badge">{YOGA_POSES.length} Poses</span>
        </div>

        <p className="subtitle">
          Each pose includes an in-app ~10s demonstration video, a 60s practice timer, and
          pose-specific step-by-step guidance.
        </p>

        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            color="var(--text-muted)"
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            type="search"
            className="input-glass"
            style={{ paddingLeft: 36 }}
            placeholder="Search yoga pose or Sanskrit name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search yoga poses"
          />
        </div>

        <div className="yoga-filter-row" role="tablist" aria-label="Filter yoga poses by category">
          {YOGA_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat}
              className={`filter-chip ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      <section className="yoga-grid">
        {filteredPoses.map((pose) => (
          <YogaCard
            key={pose.id}
            pose={pose}
            isCompletedToday={completedPosesToday.includes(pose.id)}
            onSelect={onSelectPose}
          />
        ))}
      </section>

      {filteredPoses.length === 0 ? (
        <div className="glass-card" style={{ textAlign: 'center' }}>
          <p className="subtitle">No poses matched &ldquo;{searchQuery}&rdquo;.</p>
        </div>
      ) : null}
    </div>
  );
}
