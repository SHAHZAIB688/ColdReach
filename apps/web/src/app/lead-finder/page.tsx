'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDown,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ExternalLink,
  Globe2,
  Loader2,
  Mail,
  MapPin,
  MapPinned,
  Phone,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react';
import type {
  DiscoveryCategory,
  DiscoveryLocation,
  DiscoveryResultItem,
  DiscoveryResultsQuery,
  StartDiscoveryRequest,
} from '@coldreach/shared';
import {
  COUNTRIES,
  DISCOVERY_CATEGORIES,
  getCountry,
} from '@coldreach/shared';
import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent } from 'react';

import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import { Badge, Button, EmptyState } from '@/components/ui';
import { ApiError } from '@/lib/api-client';
import {
  useDiscoveryJob,
  useDiscoveryResults,
  useSavedCountries,
  useStartDiscovery,
  useUpdateDiscoveryReview,
  useUpdateSavedCountry,
} from '@/features/discovery/use-discovery';

const categoryLabels: Record<DiscoveryCategory, string> = {
  'digital-marketing': 'Digital marketing agencies',
  recruitment: 'Recruitment agencies',
  'real-estate': 'Real estate agencies',
  healthcare: 'Healthcare clinics',
  'e-commerce': 'E-commerce businesses',
  saas: 'SaaS startups',
  logistics: 'Logistics companies',
  consulting: 'Consulting firms',
  construction: 'Construction companies',
  education: 'Education businesses',
  manufacturing: 'Manufacturing companies',
  custom: 'Custom category',
};

function countrySearchText(value: string) {
  return value.trim().toLocaleLowerCase();
}

function publicUrl(value: string): string {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function ResultCard({
  result,
  onReview,
  isUpdating,
}: {
  result: DiscoveryResultItem;
  onReview: (resultId: string, reviewStatus: DiscoveryResultItem['reviewStatus']) => void;
  isUpdating: boolean;
}) {
  const country = getCountry(result.countryCode);
  const category = DISCOVERY_CATEGORIES.find((item) => item === result.category);
  const osmType = result.sourceId.split('/')[0];
  const osmId = result.sourceId.split('/')[1];
  const mapUrl =
    osmType && osmId
      ? `https://www.openstreetmap.org/${encodeURIComponent(osmType)}/${encodeURIComponent(osmId)}`
      : 'https://www.openstreetmap.org/';

  return (
    <article className="min-w-0 rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <Building2 className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="break-words font-semibold text-foreground">{result.name}</h3>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <span>{country?.flag ?? '🌐'}</span>
                <span>{result.countryName}</span>
                <span aria-hidden="true">·</span>
                <span>{result.countryCode}</span>
                {result.city && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{result.city}</span>
                  </>
                )}
              </p>
            </div>
            <Badge variant={result.score >= 70 ? 'success' : result.score >= 40 ? 'info' : 'default'}>
              Score {result.score}
            </Badge>
          </div>
          <p className="mt-2 text-xs font-medium text-accent">
            {category ? categoryLabels[category] : result.category}
          </p>
        </div>
      </div>

      <div className="mt-4 grid min-w-0 gap-2 text-sm sm:grid-cols-2">
        {result.website ? (
          <a
            href={publicUrl(result.website)}
            target="_blank"
            rel="noreferrer"
            className="flex min-w-0 items-center gap-2 break-all text-foreground hover:text-accent"
          >
            <Globe2 className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{result.website}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          </a>
        ) : (
          <span className="flex items-center gap-2 text-muted-foreground">
            <Globe2 className="h-4 w-4 shrink-0" />
            No public website
          </span>
        )}
        {result.email ? (
          <span className="flex min-w-0 items-center gap-2 break-all text-foreground">
            <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{result.email}</span>
          </span>
        ) : (
          <span className="flex items-center gap-2 text-muted-foreground">
            <Mail className="h-4 w-4 shrink-0" />
            No public email
          </span>
        )}
        {result.phone && (
          <span className="flex min-w-0 items-center gap-2 text-foreground">
            <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{result.phone}</span>
          </span>
        )}
        {(result.address || result.region || result.postalCode) && (
          <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {[result.address, result.region, result.postalCode].filter(Boolean).join(', ')}
            </span>
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <a
          href={mapUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent"
        >
          OpenStreetMap source <ExternalLink className="h-3 w-3" />
        </a>
        <div className="flex items-center gap-2">
          {result.leadId && <Badge variant="success">Saved as lead</Badge>}
          <select
            value={result.reviewStatus}
            disabled={isUpdating}
            onChange={(event) =>
              onReview(
                result.id,
                event.target.value as DiscoveryResultItem['reviewStatus'],
              )
            }
            aria-label={`Review status for ${result.name}`}
            className="h-8 max-w-32 rounded-lg border border-border bg-surface px-2 text-xs text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          >
            <option value="NEW">New</option>
            <option value="REVIEWED">Reviewed</option>
            <option value="IGNORED">Ignored</option>
          </select>
        </div>
      </div>
    </article>
  );
}

export default function LeadFinderPage() {
  const [countrySearch, setCountrySearch] = useState('');
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [selectedCountries, setSelectedCountries] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<DiscoveryCategory[]>([]);
  const [categorySearch, setCategorySearch] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [activeLocationCountry, setActiveLocationCountry] = useState('');
  const [locations, setLocations] = useState<Record<string, DiscoveryLocation>>({});
  const [keywordInput, setKeywordInput] = useState('');
  const [keywords, setKeywords] = useState<string[]>([]);
  const [resultLimit, setResultLimit] = useState(50);
  const [minimumScore, setMinimumScore] = useState(0);
  const [websiteRequired, setWebsiteRequired] = useState(false);
  const [publicEmailRequired, setPublicEmailRequired] = useState(false);
  const [excludePreviouslyDiscovered, setExcludePreviouslyDiscovered] = useState(true);
  const [excludeExistingLeads, setExcludeExistingLeads] = useState(true);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [resultCountry, setResultCountry] = useState('');
  const [resultCity, setResultCity] = useState('');
  const [resultCategory, setResultCategory] = useState('');
  const [resultScore, setResultScore] = useState(0);
  const [resultWebsite, setResultWebsite] = useState<'any' | 'yes' | 'no'>('any');
  const [resultEmail, setResultEmail] = useState<'any' | 'yes' | 'no'>('any');
  const [resultReview, setResultReview] = useState('');
  const [resultPage, setResultPage] = useState(1);

  const savedCountriesQuery = useSavedCountries();
  const queryClient = useQueryClient();
  const updateSavedCountry = useUpdateSavedCountry();
  const startDiscovery = useStartDiscovery();
  const discoveryJobQuery = useDiscoveryJob(activeJobId);
  const job = discoveryJobQuery.data;
  const jobIsRunning =
    activeJobId !== null &&
    (discoveryJobQuery.isLoading || job?.status === 'PENDING' || job?.status === 'PROCESSING');
  const updateReview = useUpdateDiscoveryReview();
  const savedCodes = new Set((savedCountriesQuery.data ?? []).map((country) => country.code));

  const filteredCountries = useMemo(() => {
    const needle = countrySearchText(countrySearch);
    if (!needle) return COUNTRIES;
    return COUNTRIES.filter(
      (country) =>
        country.name.toLocaleLowerCase().includes(needle) ||
        country.code.toLowerCase().includes(needle),
    );
  }, [countrySearch]);

  const filteredCategories = useMemo(() => {
    const needle = countrySearchText(categorySearch);
    return DISCOVERY_CATEGORIES.filter((category) =>
      categoryLabels[category].toLocaleLowerCase().includes(needle),
    );
  }, [categorySearch]);

  const resultsQuery: DiscoveryResultsQuery = {
    page: resultPage,
    pageSize: 12,
    ...(activeJobId ? { jobId: activeJobId } : {}),
    ...(resultCountry ? { country: resultCountry } : {}),
    ...(resultCity ? { city: resultCity } : {}),
    ...(resultCategory ? { category: resultCategory } : {}),
    ...(resultScore > 0 ? { minimumScore: resultScore } : {}),
    website: resultWebsite,
    email: resultEmail,
    ...(resultReview
      ? { reviewStatus: resultReview as DiscoveryResultsQuery['reviewStatus'] }
      : {}),
  };
  const resultsQueryResult = useDiscoveryResults(resultsQuery, jobIsRunning);
  const results = resultsQueryResult.data?.data ?? [];
  const totalResults = resultsQueryResult.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalResults / 12));
  const activeLocation =
    activeLocationCountry && selectedCountries.includes(activeLocationCountry)
      ? activeLocationCountry
      : selectedCountries[0] ?? '';

  useEffect(() => {
    if (!countryPickerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCountryPickerOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [countryPickerOpen]);

  useEffect(() => {
    if (job?.status !== 'COMPLETED' && job?.status !== 'FAILED') return;
    void queryClient.invalidateQueries({ queryKey: ['discovery', 'results'] });
  }, [job?.status, queryClient]);

  useEffect(() => {
    if (selectedCountries.length === 0) setActiveLocationCountry('');
    else if (!selectedCountries.includes(activeLocationCountry)) {
      setActiveLocationCountry(selectedCountries[0]);
    }
  }, [activeLocationCountry, selectedCountries]);

  const toggleCountry = (countryCode: string) => {
    setSelectedCountries((current) => {
      if (current.includes(countryCode)) return current.filter((code) => code !== countryCode);
      if (current.length >= 10) return current;
      return [...current, countryCode];
    });
  };

  const selectMatchingCountries = () => {
    setSelectedCountries((current) => {
      const additions = filteredCountries
        .filter((country) => !current.includes(country.code))
        .slice(0, 10 - current.length)
        .map((country) => country.code);
      return [...current, ...additions];
    });
  };

  const toggleSavedCountry = (countryCode: string) => {
    void updateSavedCountry.mutateAsync({
      countryCode,
      saved: !savedCodes.has(countryCode),
    }).catch((error: unknown) => {
      setGenerationError(
        error instanceof ApiError ? error.message : 'Unable to update saved countries.',
      );
    });
  };

  const updateLocation = (
    field: keyof DiscoveryLocation,
    value: string,
  ) => {
    if (!activeLocation) return;
    setLocations((current) => ({
      ...current,
      [activeLocation]: {
        ...current[activeLocation],
        [field]: value,
      },
    }));
  };

  const toggleCategory = (category: DiscoveryCategory) => {
    setSelectedCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category],
    );
  };

  const addKeyword = () => {
    const keyword = keywordInput.trim();
    if (!keyword || keywords.some((existing) => existing.toLowerCase() === keyword.toLowerCase())) {
      setKeywordInput('');
      return;
    }
    if (keywords.length < 10) setKeywords((current) => [...current, keyword]);
    setKeywordInput('');
  };

  const handleKeywordKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addKeyword();
    }
  };

  const handleGenerate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selectedCountries.length === 0 || selectedCategories.length === 0) return;

    const selectedLocations: Record<string, DiscoveryLocation> = {};
    for (const countryCode of selectedCountries) {
      const location = locations[countryCode];
      if (!location) continue;
      const normalized: DiscoveryLocation = {};
      for (const field of ['region', 'city', 'postalCode', 'customArea'] as const) {
        const value = location[field]?.trim();
        if (value) normalized[field] = value;
      }
      if (Object.keys(normalized).length > 0) selectedLocations[countryCode] = normalized;
    }

    const request: StartDiscoveryRequest = {
      countries: selectedCountries,
      locations: selectedLocations,
      categories: selectedCategories,
      keywords: [
        ...(selectedCategories.includes('custom') && customCategory.trim()
          ? [customCategory.trim()]
          : []),
        ...keywords,
      ].slice(0, 10),
      resultLimit,
      minimumScore,
      websiteRequired,
      publicEmailRequired,
      excludePreviouslyDiscovered,
      excludeExistingLeads,
    };

    setGenerationError(null);
    try {
      const created = await startDiscovery.mutateAsync(request);
      setActiveJobId(created.id);
      setResultPage(1);
    } catch (error) {
      setGenerationError(
        error instanceof ApiError ? error.message : 'Unable to start lead discovery.',
      );
    }
  };

  const handleReview = (
    resultId: string,
    reviewStatus: DiscoveryResultItem['reviewStatus'],
  ) => {
    void updateReview.mutateAsync({ resultId, reviewStatus }).catch((error: unknown) => {
      setGenerationError(
        error instanceof ApiError ? error.message : 'Unable to update review status.',
      );
    });
  };

  const canSelectAllMatching =
    Boolean(countrySearch.trim()) &&
    filteredCountries.length > 0 &&
    selectedCountries.length < 10 &&
    filteredCountries.filter((country) => !selectedCountries.includes(country.code)).length <=
      10 - selectedCountries.length &&
    filteredCountries.some((country) => !selectedCountries.includes(country.code));
  const customCategoryNeedsKeyword =
    selectedCategories.includes('custom') &&
    !customCategory.trim() &&
    keywords.length === 0;

  return (
    <AppShell>
      <div className="min-w-0 space-y-6">
        <PageHeader
          title="Lead Finder"
          description="Discover real businesses by country, location, and category."
          icon={<MapPinned className="h-5 w-5" />}
          actions={
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                document.getElementById('discovery-results')?.scrollIntoView({
                  behavior: 'smooth',
                })
              }
            >
              View results <ArrowDown className="h-4 w-4" />
            </Button>
          }
        />

        {generationError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{generationError}</span>
            <button
              type="button"
              onClick={() => setGenerationError(null)}
              className="ml-auto rounded p-0.5 hover:bg-danger/10"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <form onSubmit={(event) => void handleGenerate(event)} className="space-y-5">
          <section className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold tracking-tight text-foreground">Countries</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Search the full ISO country directory. You can run searches without saving countries.
                </p>
              </div>
              <Badge variant="info">{COUNTRIES.length} countries</Badge>
            </div>

            <div className="relative">
              <div className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-surface px-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
                <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
                <input
                  type="search"
                  value={countrySearch}
                  onFocus={() => setCountryPickerOpen(true)}
                  onChange={(event) => {
                    setCountrySearch(event.target.value);
                    setCountryPickerOpen(true);
                  }}
                  placeholder="Search any country by name or ISO code"
                  aria-label="Search any country by name or ISO code"
                  aria-expanded={countryPickerOpen}
                  className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                />
                {countrySearch && (
                  <button
                    type="button"
                    onClick={() => setCountrySearch('')}
                    aria-label="Clear country search"
                    className="rounded p-1 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {countryPickerOpen && (
                <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-border bg-surface shadow-pop">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
                    <span className="text-xs text-muted-foreground">
                      {filteredCountries.length} matching countries · select up to 10 per search
                    </span>
                    {canSelectAllMatching && (
                      <button
                        type="button"
                        onClick={selectMatchingCountries}
                        className="text-xs font-semibold text-accent hover:underline"
                      >
                        Select all matching
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto p-1.5">
                    {filteredCountries.length === 0 ? (
                      <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                        No country matches that name or code.
                      </p>
                    ) : (
                      filteredCountries.map((country) => {
                        const selected = selectedCountries.includes(country.code);
                        const saved = savedCodes.has(country.code);
                        const atLimit = !selected && selectedCountries.length >= 10;
                        return (
                          <div
                            key={country.code}
                            className="flex min-w-0 items-center gap-1 rounded-lg hover:bg-surface-muted"
                          >
                            <button
                              type="button"
                              disabled={atLimit}
                              onClick={() => toggleCountry(country.code)}
                              className="flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <span className="w-6 shrink-0 text-lg" aria-hidden="true">
                                {country.flag}
                              </span>
                              <span className="min-w-0 flex-1 truncate">{country.name}</span>
                              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                                {country.code}
                              </span>
                              {selected && <Check className="h-4 w-4 shrink-0 text-accent" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSavedCountry(country.code)}
                              disabled={updateSavedCountry.isPending}
                              aria-label={`${saved ? 'Remove' : 'Save'} ${country.name} ${saved ? 'shortcut' : 'as shortcut'}`}
                              className="mr-2 rounded-lg p-2 text-muted-foreground hover:bg-accent-soft hover:text-accent disabled:opacity-50"
                            >
                              <Star className={`h-4 w-4 ${saved ? 'fill-current text-accent' : ''}`} />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                  <div className="border-t border-border px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setCountryPickerOpen(false)}
                      className="text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>

            {selectedCountries.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2" aria-label="Selected countries">
                {selectedCountries.map((code) => {
                  const country = getCountry(code);
                  if (!country) return null;
                  return (
                    <span
                      key={code}
                      className="inline-flex max-w-full items-center gap-2 rounded-full border border-accent/20 bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent"
                    >
                      <span aria-hidden="true">{country.flag}</span>
                      <span className="max-w-48 truncate">{country.name}</span>
                      <span className="font-mono opacity-75">{country.code}</span>
                      <button
                        type="button"
                        onClick={() => toggleCountry(code)}
                        aria-label={`Remove ${country.name}`}
                        className="rounded-full p-0.5 hover:bg-accent/10"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  );
                })}
              </div>
              {selectedCategories.includes('custom') && (
                <label className="mt-4 block max-w-lg text-xs font-medium text-muted-foreground">
                  Describe the custom business category
                  <input
                    value={customCategory}
                    onChange={(event) => setCustomCategory(event.target.value)}
                    placeholder="For example, recruitment software"
                    maxLength={60}
                    className="mt-1.5 h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
                  />
                  {customCategoryNeedsKeyword && (
                    <span className="mt-1 block text-warning">
                      Add a category name or keyword to avoid a broad company search.
                    </span>
                  )}
                </label>
              )}
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">
                Choose at least one country. Saved shortcuts are optional and do not limit this directory.
              </p>
            )}

            <div className="mt-5 border-t border-border pt-4">
              <div className="mb-2 flex items-center gap-2">
                <Star className="h-4 w-4 text-accent" />
                <h3 className="text-sm font-semibold">Saved countries</h3>
                <span className="text-xs text-muted-foreground">shortcuts only</span>
              </div>
              {savedCountriesQuery.isLoading ? (
                <p className="text-xs text-muted-foreground">Loading saved shortcuts…</p>
              ) : savedCountriesQuery.isError ? (
                <p className="text-xs text-danger">Saved shortcuts could not be loaded.</p>
              ) : (savedCountriesQuery.data ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Save countries with the star in search for quick access next time.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {savedCountriesQuery.data?.map((country) => (
                    <span
                      key={country.code}
                      className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-muted px-2.5 py-1.5 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => toggleCountry(country.code)}
                        className="inline-flex min-w-0 items-center gap-2 text-left font-medium hover:text-accent"
                      >
                        <span aria-hidden="true">{country.flag}</span>
                        <span className="max-w-36 truncate">{country.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSavedCountry(country.code)}
                        aria-label={`Remove ${country.name} from saved countries`}
                        className="rounded p-0.5 text-muted-foreground hover:text-danger"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-6">
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <MapPin className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-semibold tracking-tight">Location filters</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Leave these blank to search a whole country. Location coverage depends on mapped OpenStreetMap boundaries and address tags.
                </p>
              </div>
            </div>
            {selectedCountries.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">
                Select a country to add optional region, city, postal code, or area filters.
              </p>
            ) : (
              <div className="space-y-3">
                {selectedCountries.length > 1 && (
                  <label className="block max-w-sm text-xs font-medium text-muted-foreground">
                    Apply location to
                    <select
                      value={activeLocation}
                      onChange={(event) => setActiveLocationCountry(event.target.value)}
                      className="mt-1.5 h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground"
                    >
                      {selectedCountries.map((code) => {
                        const country = getCountry(code);
                        return (
                          <option key={code} value={code}>
                            {country?.name ?? code} ({code})
                          </option>
                        );
                      })}
                    </select>
                  </label>
                )}
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {([
                    ['region', 'State / province / region (if available)'],
                    ['city', 'City'],
                    ['postalCode', 'Postal code'],
                    ['customArea', 'Custom location or area'],
                  ] as const).map(([field, label]) => (
                    <label key={field} className="min-w-0 text-xs font-medium text-muted-foreground">
                      {label}
                      <input
                        value={locations[activeLocation]?.[field] ?? ''}
                        onChange={(event) => updateLocation(field, event.target.value)}
                        placeholder={
                          field === 'region'
                            ? 'Optional'
                            : field === 'city'
                              ? 'Any city'
                              : field === 'postalCode'
                                ? 'Optional'
                                : 'Neighborhood or area'
                        }
                        maxLength={field === 'customArea' ? 120 : field === 'postalCode' ? 24 : 100}
                        className="mt-1.5 h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-accent focus:ring-2 focus:ring-accent/20"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-6">
            <div className="mb-4">
              <h2 className="font-semibold tracking-tight">Business categories</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Choose one or more types. Business category tags are based on the source’s public map data.
              </p>
            </div>
            <div className="relative mb-3 max-w-lg">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={categorySearch}
                onChange={(event) => setCategorySearch(event.target.value)}
                placeholder="Search categories"
                aria-label="Search business categories"
                className="h-10 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {filteredCategories.map((category) => {
                const checked = selectedCategories.includes(category);
                return (
                  <label
                    key={category}
                    className={`flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border px-3 py-3 text-sm transition-colors ${
                      checked
                        ? 'border-accent/40 bg-accent-soft/50 text-foreground'
                        : 'border-border bg-surface hover:bg-surface-muted'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCategory(category)}
                      className="mt-0.5 accent-[var(--color-accent)]"
                    />
                    <span className="min-w-0">{categoryLabels[category]}</span>
                  </label>
                );
              })}
            </div>
            {selectedCategories.length === 0 && (
              <p className="mt-2 text-xs text-muted-foreground">Select at least one category to generate results.</p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-6">
            <h2 className="font-semibold tracking-tight">Custom keywords</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Search business names for terms such as web development, online booking, or business automation.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                value={keywordInput}
                onChange={(event) => setKeywordInput(event.target.value)}
                onKeyDown={handleKeywordKeyDown}
                placeholder="Type a keyword and press Enter"
                maxLength={60}
                aria-label="Custom keyword"
                className="h-10 min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
              <Button type="button" variant="secondary" onClick={addKeyword} disabled={!keywordInput.trim() || keywords.length >= 10}>
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Add</span>
              </Button>
            </div>
            {keywords.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {keywords.map((keyword) => (
                  <span key={keyword} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent">
                    <span className="max-w-52 truncate">{keyword}</span>
                    <button
                      type="button"
                      onClick={() => setKeywords((current) => current.filter((item) => item !== keyword))}
                      aria-label={`Remove keyword ${keyword}`}
                      className="rounded-full p-0.5 hover:bg-accent/10"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-6">
            <div className="mb-4 flex items-center gap-2">
              <CircleHelp className="h-4 w-4 text-accent" />
              <h2 className="font-semibold tracking-tight">Discovery settings</h2>
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <label className="block text-sm">
                <span className="font-medium">Maximum businesses to inspect</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  Provider limit: 50 results per country, 250 per job.
                </span>
                <input
                  type="number"
                  min={1}
                  max={250}
                  value={resultLimit}
                  onChange={(event) => setResultLimit(Math.max(1, Math.min(250, Number(event.target.value) || 1)))}
                  className="mt-2 h-10 w-full max-w-48 rounded-xl border border-border bg-surface px-3 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="flex items-center justify-between gap-3 font-medium">
                  Minimum lead score <span className="text-accent">{minimumScore}/100</span>
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  Based on public contact and location fields; not independently verified.
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={minimumScore}
                  onChange={(event) => setMinimumScore(Number(event.target.value))}
                  className="mt-3 w-full accent-[var(--color-accent)]"
                  aria-label="Minimum lead score"
                />
              </label>
            </div>
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              {([
                [websiteRequired, setWebsiteRequired, 'Require a public website'],
                [publicEmailRequired, setPublicEmailRequired, 'Require a public email address'],
                [excludePreviouslyDiscovered, setExcludePreviouslyDiscovered, 'Exclude previously discovered businesses'],
                [excludeExistingLeads, setExcludeExistingLeads, 'Exclude businesses already in Leads'],
              ] as const).map(([checked, setChecked, label]) => (
                <label key={label} className="flex min-w-0 items-start gap-3 rounded-xl border border-border px-3 py-3 text-sm">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) => setChecked(event.target.checked)}
                    className="mt-0.5 accent-[var(--color-accent)]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-2xl text-xs leading-5 text-muted-foreground">
                Searches use public OpenStreetMap data. Country-wide searches sample up to five mapped top-level regions to limit provider load. Coverage varies by country and category. Public contact details are source tags; external enrichment and email verification are not run, and no emails are sent.
              </p>
              <Button
                type="submit"
                size="lg"
                disabled={
                  selectedCountries.length === 0 ||
                  selectedCategories.length === 0 ||
                  customCategoryNeedsKeyword ||
                  startDiscovery.isPending
                }
                className="w-full shrink-0 sm:w-auto"
              >
                {startDiscovery.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                {startDiscovery.isPending ? 'Starting…' : 'Generate leads'}
              </Button>
            </div>
          </section>
        </form>

        {activeJobId && (
          <section className="sticky top-16 z-20 rounded-2xl border border-accent/20 bg-surface/95 p-4 shadow-pop backdrop-blur sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {jobIsRunning ? (
                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                ) : job?.status === 'FAILED' || discoveryJobQuery.isError ? (
                  <AlertCircle className="h-4 w-4 text-danger" />
                ) : job?.status === 'COMPLETED' ? (
                  <Check className="h-4 w-4 text-success" />
                ) : (
                  <Loader2 className="h-4 w-4 animate-spin text-accent" />
                )}
                <h2 className="text-sm font-semibold">
                  {jobIsRunning
                    ? 'Discovering businesses'
                    : job?.status === 'FAILED'
                      ? 'Discovery failed'
                      : discoveryJobQuery.isError
                        ? 'Progress unavailable'
                        : job?.status === 'COMPLETED'
                          ? 'Discovery complete'
                          : 'Waiting for discovery worker'}
                </h2>
              </div>
              <span className="text-xs text-muted-foreground">
                {job ? `${job.completedCountries} of ${job.totalCountries} countries` : 'Connecting to queue…'}
              </span>
            </div>
            {job?.currentLocation && (
              <p className="mt-2 truncate text-xs text-muted-foreground">
                Searching: {job.currentLocation}
              </p>
            )}
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted"
              role="progressbar"
              aria-label="Discovery progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={job?.progress ?? 0}
            >
              <div
                className="grad-primary h-full rounded-full transition-[width] duration-500"
                style={{ width: `${job?.progress ?? 0}%` }}
              />
            </div>
            {job && (
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3 xl:grid-cols-6">
                <span>Businesses: <strong>{job.businessesFound}</strong></span>
                <span>New leads saved: <strong>{job.newLeadsSaved}</strong></span>
                <span>Duplicates skipped: <strong>{job.duplicatesSkipped}</strong></span>
                <span>Public contact details: <strong>{job.publicContactDetailsFound}</strong></span>
                <span>Enrichment successes: <strong>{job.enrichmentSuccesses}</strong></span>
                <span>Verification: <strong>{job.verificationResults} (not run)</strong></span>
                <span>Failed requests: <strong>{job.failedRequests}</strong></span>
              </div>
            )}
            {job && (
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                <span className="mr-1 text-muted-foreground">Countries:</span>
                {job.countries.map((code) => {
                  const country = getCountry(code);
                  const location = job.locations[code];
                  const locationName = [
                    location?.region,
                    location?.city,
                    location?.postalCode,
                    location?.customArea,
                  ]
                    .filter(Boolean)
                    .join(', ');
                  return (
                    <Badge key={code} variant="info">
                      {country?.flag} {country?.name ?? code}
                      {locationName ? ` · ${locationName}` : ''}
                    </Badge>
                  );
                })}
                <span className="ml-2 mr-1 text-muted-foreground">Categories:</span>
                {job.categories.map((category) => (
                  <Badge key={category}>{categoryLabels[category]}</Badge>
                ))}
              </div>
            )}
            {job?.errorMessage && (
              <p className={`mt-3 text-xs ${job.status === 'FAILED' ? 'text-danger' : 'text-warning'}`}>
                {job.errorMessage}
              </p>
            )}
            {discoveryJobQuery.isError && (
              <p className="mt-3 text-xs text-danger">
                Discovery progress could not be refreshed. Your job may still be running.
              </p>
            )}
          </section>
        )}

        <section id="discovery-results" className="scroll-mt-24 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Discovery results</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Real businesses found in public map data. Records without an email remain available here and are not converted into email leads.
              </p>
            </div>
            <Badge variant="info">{totalResults.toLocaleString()} businesses</Badge>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-3 shadow-card sm:p-4">
            <div className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
              <select
                value={resultCountry}
                onChange={(event) => {
                  setResultCountry(event.target.value);
                  setResultPage(1);
                }}
                aria-label="Filter results by country"
                className="h-10 min-w-0 rounded-xl border border-border bg-surface px-3 text-sm"
              >
                <option value="">All countries</option>
                {COUNTRIES.map((country) => (
                  <option key={country.code} value={country.code}>
                    {country.name} ({country.code})
                  </option>
                ))}
              </select>
              <input
                value={resultCity}
                onChange={(event) => {
                  setResultCity(event.target.value);
                  setResultPage(1);
                }}
                placeholder="City"
                aria-label="Filter results by city"
                className="h-10 min-w-0 rounded-xl border border-border bg-surface px-3 text-sm"
              />
              <select
                value={resultCategory}
                onChange={(event) => {
                  setResultCategory(event.target.value);
                  setResultPage(1);
                }}
                aria-label="Filter results by category"
                className="h-10 min-w-0 rounded-xl border border-border bg-surface px-3 text-sm"
              >
                <option value="">All categories</option>
                {DISCOVERY_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {categoryLabels[category]}
                  </option>
                ))}
              </select>
              <select
                value={resultScore}
                onChange={(event) => {
                  setResultScore(Number(event.target.value));
                  setResultPage(1);
                }}
                aria-label="Filter results by minimum score"
                className="h-10 min-w-0 rounded-xl border border-border bg-surface px-3 text-sm"
              >
                <option value={0}>Any score</option>
                <option value={40}>Score 40+</option>
                <option value={60}>Score 60+</option>
                <option value={80}>Score 80+</option>
              </select>
              <select
                value={resultWebsite}
                onChange={(event) => {
                  setResultWebsite(event.target.value as typeof resultWebsite);
                  setResultPage(1);
                }}
                aria-label="Filter results by website"
                className="h-10 min-w-0 rounded-xl border border-border bg-surface px-3 text-sm"
              >
                <option value="any">Any website</option>
                <option value="yes">Has website</option>
                <option value="no">No website</option>
              </select>
              <select
                value={resultEmail}
                onChange={(event) => {
                  setResultEmail(event.target.value as typeof resultEmail);
                  setResultPage(1);
                }}
                aria-label="Filter results by email"
                className="h-10 min-w-0 rounded-xl border border-border bg-surface px-3 text-sm"
              >
                <option value="any">Any email</option>
                <option value="yes">Has email</option>
                <option value="no">No email</option>
              </select>
              <select
                value={resultReview}
                onChange={(event) => {
                  setResultReview(event.target.value);
                  setResultPage(1);
                }}
                aria-label="Filter results by review status"
                className="h-10 min-w-0 rounded-xl border border-border bg-surface px-3 text-sm"
              >
                <option value="">All reviews</option>
                <option value="NEW">New</option>
                <option value="REVIEWED">Reviewed</option>
                <option value="IGNORED">Ignored</option>
              </select>
            </div>
          </div>

          {resultsQueryResult.isLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-border bg-surface px-4 py-12 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading discovery results…
            </div>
          ) : resultsQueryResult.isError ? (
            <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/10 p-5 text-sm text-danger">
              Results could not be loaded. Please try again.
            </div>
          ) : results.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-5 w-5" />}
              title={activeJobId ? 'No matching businesses yet' : 'No discoveries yet'}
              description={
                activeJobId
                  ? 'Results will appear here as country searches finish. If none are found, the provider may have limited coverage for your filters.'
                  : 'Choose any country and business category above to start a real OpenStreetMap discovery job.'
              }
            />
          ) : (
            <>
              <div className="grid min-w-0 gap-3 lg:grid-cols-2">
                {results.map((result) => (
                  <ResultCard
                    key={result.id}
                    result={result}
                    onReview={handleReview}
                    isUpdating={updateReview.isPending}
                  />
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-3">
                <span className="text-xs text-muted-foreground">
                  Page {resultPage} of {totalPages} · {totalResults.toLocaleString()} businesses
                </span>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={resultPage <= 1}
                    onClick={() => setResultPage((page) => page - 1)}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" /> Previous
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={resultPage >= totalPages}
                    onClick={() => setResultPage((page) => page + 1)}
                  >
                    Next <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
