
import React, { useEffect, useMemo, useState } from "react";
import "./InternshipMatching.css";

const API_URL = "http://127.0.0.1:8000";
const getToken = () => localStorage.getItem("accessToken");

const getSkills = (data) => {
  if (!data) return [];

  if (Array.isArray(data)) {
    return [...new Set(
      data
        .filter((skill) => typeof skill === "string" && skill.trim())
        .map((skill) => skill.trim())
    )];
  }

  if (typeof data === "string") {
    return [...new Set(
      data.split(/[,;\n]/).map((skill) => skill.trim()).filter(Boolean)
    )];
  }

  const fields = [
    "technical_skills",
    "programming_languages",
    "developer_tools",
    "frameworks",
    "soft_skills",
    "skills",
  ];

  const skills = fields.flatMap((field) => {
    const value = data[field];

    if (Array.isArray(value)) return value;

    if (typeof value === "string") {
      return value.split(/[,;\n]/).map((item) => item.trim());
    }

    return [];
  });

  return [...new Set(
    skills
      .filter((skill) => typeof skill === "string" && skill.trim())
      .map((skill) => skill.trim())
  )];
};

const getRequiredSkills = (internship) => {
  if (!internship) return [];

  if (Array.isArray(internship)) {
    return [...new Set(
      internship
        .filter((skill) => typeof skill === "string" && skill.trim())
        .map((skill) => skill.trim())
    )];
  }

  if (typeof internship === "string") {
    return [...new Set(
      internship.split(/[,;\n]/).map((skill) => skill.trim()).filter(Boolean)
    )];
  }

  const fields = ["required_skills", "preferred_skills", "skills"];

  return [...new Set(
    fields.flatMap((field) => {
      const value = internship?.[field];

      if (Array.isArray(value)) return value;

      if (typeof value === "string") {
        return value.split(/[,;\n]/).map((item) => item.trim());
      }

      return [];
    }).filter((skill) => typeof skill === "string" && skill.trim())
      .map((skill) => skill.trim())
  )];
};

const getSimilarity = (match) => {
  const score = Number(match?.similarity_score);
  return Number.isFinite(score) ? score : null;
};

const formatSimilarity = (score) => {
  if (score === null || score === undefined) return "N/A";
  return `${(score * 100).toFixed(1)}%`;
};

const getWorkMode = (match) => {
  const mode = [
    match?.work_mode,
    match?.work_arrangement,
    match?.mode,
  ].find((value) => typeof value === "string" && value.trim());

  if (!mode) return "";
  const normalized = mode.toLowerCase();

  if (normalized.includes("remote")) return "Remote";
  if (normalized.includes("hybrid")) return "Hybrid";

  if (
    normalized.includes("on-site") ||
    normalized.includes("onsite") ||
    normalized.includes("office")
  ) return "On-site";

  return mode;
};

const InternshipMatching = () => {
  const [selectedResume, setSelectedResume] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [activeInsight, setActiveInsight] = useState("");

  const [resumes, setResumes] = useState([]);
  const [matches, setMatches] = useState([]);
  const [candidateData, setCandidateData] = useState({});
  const [matchExplanations, setMatchExplanations] = useState(null);

  const [loadingResumes, setLoadingResumes] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [scoreFilter, setScoreFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [sortBy, setSortBy] = useState("highest");

  useEffect(() => {
    const fetchResumes = async () => {
      const token = getToken();

      if (!token) {
        setNotice("Please log in to view your uploaded resumes.");
        setLoadingResumes(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/resumes`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || "Could not load resumes.");
        }

        const resumeList = Array.isArray(data.resumes)
          ? data.resumes
          : [];

        setResumes(resumeList);

        if (resumeList.length > 0) {
          setSelectedResume(String(resumeList[0].resume_id));
        }
      } catch (error) {
        setNotice(error.message || "Unable to load resumes.");
      } finally {
        setLoadingResumes(false);
      }
    };

    fetchResumes();
  }, []);

  const handleAnalyze = async () => {
    if (!selectedResume) {
      setNotice("Please select a parsed resume first.");
      return;
    }

    const token = getToken();

    if (!token) {
      setNotice("Your login session is missing. Please log in again.");
      return;
    }

    setAnalyzing(true);
    setNotice("");
    setSelectedMatch(null);
    setActiveInsight("");
    setMatches([]);
    setHasAnalyzed(false);
    setMatchExplanations(null);

    try {
      const response = await fetch(
        `${API_URL}/match-resume/${selectedResume}`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Internship matching failed.");
      }

      const results = Array.isArray(data.matching_internships)
        ? data.matching_internships
        : [];

      setMatches(results);
      setCandidateData(data.parsed_data || {});
      setMatchExplanations(data.match_explanations || null);
      setHasAnalyzed(true);

      if (results.length === 0) {
        setNotice("No matching internships were found for this resume.");
      }
    } catch (error) {
      setNotice(error.message || "Something went wrong during matching.");
    } finally {
      setAnalyzing(false);
    }
  };

  const candidateSkills = useMemo(
    () => getSkills(candidateData),
    [candidateData]
  );

  const enrichedMatches = useMemo(() => {
    return matches.map((match, index) => {
      const requiredSkills = getRequiredSkills(match);

      const matchedSkills = Array.isArray(match.matched_skills)
        ? getSkills(match.matched_skills)
        : requiredSkills.filter((required) =>
            candidateSkills.some(
              (candidate) =>
                candidate.toLowerCase() === required.toLowerCase()
            )
          );

      const missingSkills = Array.isArray(match.missing_skills)
        ? getSkills(match.missing_skills)
        : requiredSkills.filter((required) =>
            !candidateSkills.some(
              (candidate) =>
                candidate.toLowerCase() === required.toLowerCase()
            )
          );

      return {
        ...match,
        id: match.id ?? match.internship_id ?? index,
        matched_skills: matchedSkills,
        missing_skills: missingSkills,
        similarity_score: getSimilarity(match),
      };
    });
  }, [matches, candidateSkills]);

  const averageSimilarity = useMemo(() => {
    const scores = enrichedMatches
      .map((match) => match.similarity_score)
      .filter((score) => score !== null);

    if (!scores.length) return null;

    return scores.reduce((total, score) => total + score, 0) /
      scores.length;
  }, [enrichedMatches]);

  const bestMatch = useMemo(() => {
    const scored = enrichedMatches.filter(
      (match) => match.similarity_score !== null
    );

    if (!scored.length) return null;

    return Math.max(...scored.map((match) => match.similarity_score));
  }, [enrichedMatches]);

  const totalRequiredSkills = enrichedMatches.reduce(
    (total, match) => total + getRequiredSkills(match).length,
    0
  );

  const totalMatchedSkills = enrichedMatches.reduce(
    (total, match) => total + (match.matched_skills?.length || 0),
    0
  );

  const skillMatchPercentage = totalRequiredSkills
    ? Math.round((totalMatchedSkills / totalRequiredSkills) * 100)
    : 0;

  const skillGapFrequency = useMemo(() => {
    const frequency = {};

    enrichedMatches.forEach((match) => {
      (match.missing_skills || []).forEach((skill) => {
        const key = skill.toLowerCase();

        if (!frequency[key]) {
          frequency[key] = { name: skill, count: 0 };
        }

        frequency[key].count += 1;
      });
    });

    return Object.values(frequency).sort(
      (a, b) => b.count - a.count
    );
  }, [enrichedMatches]);

  const uniqueMatchedSkills = useMemo(
    () => [...new Map(
      enrichedMatches
        .flatMap((match) => match.matched_skills || [])
        .map((skill) => [skill.toLowerCase(), skill])
    ).values()],
    [enrichedMatches]
  );

  const uniqueMissingSkills = useMemo(
    () => [...new Map(
      enrichedMatches
        .flatMap((match) => match.missing_skills || [])
        .map((skill) => [skill.toLowerCase(), skill])
    ).values()],
    [enrichedMatches]
  );

  const locations = useMemo(
    () => [...new Set(
      enrichedMatches
        .map((match) => match.location)
        .filter(Boolean)
    )],
    [enrichedMatches]
  );

  const filteredMatches = useMemo(() => {
    let result = [...enrichedMatches];

    if (searchTerm.trim()) {
      const search = searchTerm.toLowerCase();

      result = result.filter((match) =>
        `${match.title || ""} ${match.company || ""} ${match.location || ""}`
          .toLowerCase()
          .includes(search)
      );
    }

    if (locationFilter && locationFilter !== "all") {
      result = result.filter(
        (match) => match.location === locationFilter
      );
    }

    if (scoreFilter && scoreFilter !== "all") {
      result = result.filter((match) => {
        const score = match.similarity_score;
        if (score === null) return false;
        if (scoreFilter === "high") return score >= 0.7;
        if (scoreFilter === "medium") return score >= 0.4 && score < 0.7;
        if (scoreFilter === "low") return score < 0.4;
        return true;
      });
    }

    result.sort((a, b) => {
      const scoreA = a.similarity_score ?? -Infinity;
      const scoreB = b.similarity_score ?? -Infinity;

      return sortBy === "lowest"
        ? scoreA - scoreB
        : scoreB - scoreA;
    });

    return result;
  }, [enrichedMatches, searchTerm, locationFilter, scoreFilter, sortBy]);

  const personalizedMatches = useMemo(
    () => [...enrichedMatches]
      .sort(
        (a, b) =>
          (b.similarity_score ?? -Infinity) -
          (a.similarity_score ?? -Infinity)
      )
      .slice(0, 5),
    [enrichedMatches]
  );

  const scoreDistribution = useMemo(() => {
    const ranges = [
      { label: "0–20%", min: 0, max: 0.2 },
      { label: "21–40%", min: 0.2, max: 0.4 },
      { label: "41–60%", min: 0.4, max: 0.6 },
      { label: "61–80%", min: 0.6, max: 0.8 },
      { label: "81–100%", min: 0.8, max: Infinity },
    ];

    return ranges.map((range) => ({
      ...range,
      count: enrichedMatches.filter((match) =>
        match.similarity_score !== null &&
        match.similarity_score >= range.min &&
        match.similarity_score < range.max
      ).length,
    }));
  }, [enrichedMatches]);

  const maximumDistribution = Math.max(
    1,
    ...scoreDistribution.map((item) => item.count)
  );

  const selectedResumeName = resumes.find(
    (resume) => String(resume.resume_id) === selectedResume
  )?.file_name;

  const openInsight = (name) => {
    setActiveInsight((current) => current === name ? "" : name);
  };

  const closeNotice = () => setNotice("");

  return (
    <div className="matching-page">
      {/* HERO SECTION */}
      <section className="matching-hero">
        <div className="matching-hero-content">
          <div className="matching-eyebrow">
            <span>✦</span> AI-POWERED CAREER MATCHING
          </div>

          <h1>
            Find Internships That
            <br />
            <span>Match Your Potential</span>
          </h1>

          <p>
            Discover opportunities that align with your skills, education
            and career goals with intelligent resume-based matching.
          </p>

          <div className="matching-hero-pills">
            <span>✧ Smart Matching</span>
            <span>♡ Skill-Based Discovery</span>
            <span>✦ Career Growth</span>
          </div>
        </div>

        <div className="matching-hero-art" aria-hidden="true">
          <div className="matching-orbit orbit-one"></div>
          <div className="matching-orbit orbit-two"></div>
          <div className="matching-hero-star">✦</div>
          <div className="matching-hero-sparkle sparkle-one">✧</div>
          <div className="matching-hero-sparkle sparkle-two">✦</div>
          <div className="matching-hero-icon">♧</div>
        </div>

        <div className="matching-hero-bottom">
          <span>✦ Your Next Opportunity Starts Here</span>
          <span>PERSONALIZED DISCOVERY</span>
        </div>
      </section>

      {/* RESUME SELECTION */}
      <section className="matching-resume-section">
        <div className="matching-section-heading">
          <div>
            <span className="matching-section-tag">LET'S GET STARTED</span>
            <h2>Select Your Parsed Resume</h2>
            <p>
              Choose a resume that you have already uploaded and parsed
              in the Resume Parser section.
            </p>
          </div>
          <div className="matching-resume-icon">📄</div>
        </div>

        <div className="matching-resume-card">
          <label htmlFor="parsedResume">
            <span className="matching-label-icon">✧</span>
            Choose a parsed resume
          </label>

          <select
            id="parsedResume"
            value={selectedResume}
            onChange={(e) => {
              setSelectedResume(e.target.value);
              setMatches([]);
              setHasAnalyzed(false);
              setCandidateData({});
              setMatchExplanations(null);
              setSelectedMatch(null);
              setActiveInsight("");
            }}
            className="matching-resume-select"
            disabled={loadingResumes || resumes.length === 0}
          >
            <option value="">
              {loadingResumes
                ? "Loading your resumes..."
                : resumes.length === 0
                  ? "No uploaded resume found. Please upload one first."
                  : "Select a resume"}
            </option>

            {resumes.map((resume) => (
              <option
                key={resume.resume_id}
                value={String(resume.resume_id)}
              >
                {resume.file_name}
              </option>
            ))}
          </select>

          <div className="matching-resume-info">
            <span>ⓘ</span>
            {loadingResumes
              ? "Fetching your saved resumes..."
              : selectedResumeName
                ? `Selected resume: ${selectedResumeName}`
                : "Your uploaded resumes will appear here."}
          </div>

          <button
            type="button"
            className="matching-analyze-btn"
            onClick={handleAnalyze}
            disabled={!selectedResume || analyzing || loadingResumes}
          >
            <span>✦</span>
            {analyzing ? "Analyzing Resume..." : "Analyze My Resume"}
            <span className="matching-btn-arrow">
              {analyzing ? "..." : "→"}
            </span>
          </button>
        </div>
      </section>

      {/* MATCHING OVERVIEW */}
      <section className="matching-dashboard-section">
        <div className="matching-dashboard-heading">
          <div>
            <span className="matching-section-tag">
              YOUR MATCHING INSIGHTS
            </span>
            <h2>Matching Overview</h2>
            <p>
              A summary of how well your resume matches available internships.
            </p>
          </div>

          <span className="matching-live-status">
            <span></span>
            {analyzing
              ? "Analyzing..."
              : hasAnalyzed
                ? "Analysis Complete"
                : "Awaiting Analysis"}
          </span>
        </div>

        <div className="matching-stat-grid">
          <div className="matching-stat-card">
            <div className="matching-stat-top">
              <span className="matching-stat-icon lavender">✧</span>
              <span className="matching-stat-label">TOTAL MATCHES</span>
            </div>
            <strong>{hasAnalyzed ? matches.length : "—"}</strong>
            <small>Internships returned by FAISS</small>
          </div>

          <div className="matching-stat-card">
            <div className="matching-stat-top">
              <span className="matching-stat-icon pink">◎</span>
              <span className="matching-stat-label">
                AVERAGE SIMILARITY
              </span>
            </div>
            <strong>
              {hasAnalyzed ? formatSimilarity(averageSimilarity) : "—"}
            </strong>
            <small>Average cosine similarity score</small>
          </div>

          <div className="matching-stat-card">
            <div className="matching-stat-top">
              <span className="matching-stat-icon blue">♧</span>
              <span className="matching-stat-label">BEST SIMILARITY</span>
            </div>
            <strong>
              {hasAnalyzed ? formatSimilarity(bestMatch) : "—"}
            </strong>
            <small>Highest similarity score</small>
          </div>

          <div className="matching-stat-card">
            <div className="matching-stat-top">
              <span className="matching-stat-icon peach">✦</span>
              <span className="matching-stat-label">SKILL OVERLAP</span>
            </div>
            <strong>
              {hasAnalyzed ? `${skillMatchPercentage}%` : "—"}
            </strong>
            <small>Based on available internship skill fields</small>
          </div>
        </div>
      </section>

      {/* MATCH ANALYTICS */}
      <section className="matching-dashboard-section">
        <div className="matching-dashboard-heading">
          <div>
            <span className="matching-section-tag">VISUAL ANALYTICS</span>
            <h2>Match Analytics</h2>
            <p>
              Visual insights into your internship similarity and skill alignment.
            </p>
          </div>
        </div>

        <div className="matching-chart-grid">
          {/* SIMILARITY DISTRIBUTION */}
          <div className="matching-chart-card">
            <div className="matching-chart-heading">
              <div>
                <h3>Similarity Score Distribution</h3>
                <p>Distribution of internships by cosine similarity</p>
              </div>
              <span className="matching-chart-symbol">▥</span>
            </div>

            <div className="matching-chart-placeholder">
              <div className="matching-chart-y-labels">
                <span>{maximumDistribution}</span>
                <span>{Math.ceil(maximumDistribution * 0.75)}</span>
                <span>{Math.ceil(maximumDistribution * 0.5)}</span>
                <span>{Math.ceil(maximumDistribution * 0.25)}</span>
                <span>0</span>
              </div>

              <div className="matching-chart-plot">
                <div className="matching-chart-gridlines">
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                  <span></span>
                </div>

                {hasAnalyzed ? (
                  <div className="matching-chart-bars">
                    {scoreDistribution.map((item) => (
                      <div className="matching-chart-bar-item" key={item.label}>
                        <div className="matching-chart-bar-track">
                          <div
                            className="matching-chart-bar"
                            style={{
                              height: `${(item.count / maximumDistribution) * 100}%`,
                            }}
                            title={`${item.count} internships`}
                          ></div>
                        </div>
                        <small>{item.count}</small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="matching-chart-empty">
                    <span>▥</span>
                    <strong>No analytics available yet</strong>
                    <small>
                      Analyze a resume to view similarity distribution.
                    </small>
                  </div>
                )}
              </div>
            </div>

            <div className="matching-chart-x-labels">
              {scoreDistribution.map((item) => (
                <span key={item.label}>{item.label}</span>
              ))}
            </div>
          </div>

          {/* SKILLS COMPATIBILITY */}
          <div className="matching-chart-card">
            <div className="matching-chart-heading">
              <div>
                <h3>Skills Compatibility</h3>
                <p>Comparison with internship skill requirements</p>
              </div>
              <span className="matching-chart-symbol">✧</span>
            </div>

            <div className="matching-skills-placeholder">
              <div className="matching-empty-ring">
                <span>
                  {hasAnalyzed ? `${skillMatchPercentage}%` : "—"}
                </span>
                <small>SKILL OVERLAP</small>
              </div>

              <strong>
                {hasAnalyzed
                  ? `${totalMatchedSkills} of ${totalRequiredSkills} skills matched`
                  : "Analyze your resume first"}
              </strong>

              <p>
                Your skill compatibility insights will appear after resume analysis.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE CAREER INSIGHTS */}
      <section className="matching-insights-section">
        <div className="matching-section-heading">
          <div>
            <span className="matching-section-tag">YOUR CAREER INSIGHTS</span>
            <h2>Explore Your Insights</h2>
            <p>Click any card to explore your personalized analysis.</p>
          </div>
        </div>

        <div className="matching-empty-features">
          <button
            type="button"
            onClick={() => openInsight("skills")}
            aria-expanded={activeInsight === "skills"}
          >
            <span>✧</span>
            <strong>Skill Compatibility</strong>
            <small>Explore skills matched with internship requirements.</small>
            <b>Explore Insights →</b>
          </button>

          <button
            type="button"
            onClick={() => openInsight("matches")}
            aria-expanded={activeInsight === "matches"}
          >
            <span>♡</span>
            <strong>Personalized Matches</strong>
            <small>Discover your strongest internship opportunities.</small>
            <b>View Matches →</b>
          </button>

          <button
            type="button"
            onClick={() => openInsight("gaps")}
            aria-expanded={activeInsight === "gaps"}
          >
            <span>⌁</span>
            <strong>Skill Gap Insights</strong>
            <small>See skills not found in your extracted resume data.</small>
            <b>View Skill Gaps →</b>
          </button>
        </div>

        {activeInsight === "skills" && (
          <div className="matching-insight-panel">
            <h3>✧ Skill Compatibility</h3>

            {!hasAnalyzed ? (
              <p>Analyze your resume first to view skill compatibility.</p>
            ) : (
              <>
                <p>
                  {totalMatchedSkills} of {totalRequiredSkills} skill entries
                  matched across the internship results.
                </p>

                <h4>Matched Skills</h4>
                <div className="matching-insight-tags">
                  {uniqueMatchedSkills.length ? (
                    uniqueMatchedSkills.map((skill, index) => (
                      <span key={`${skill}-${index}`}>{skill}</span>
                    ))
                  ) : (
                    <p>No matched skills found.</p>
                  )}
                </div>

                <h4>Candidate Skills</h4>
                <div className="matching-insight-tags">
                  {candidateSkills.length ? (
                    candidateSkills.map((skill, index) => (
                      <span key={`${skill}-${index}`}>{skill}</span>
                    ))
                  ) : (
                    <p>No candidate skills were extracted.</p>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {activeInsight === "matches" && (
          <div className="matching-insight-panel">
            <h3>♡ Personalized Matches</h3>

            {!hasAnalyzed ? (
              <p>Analyze your resume first to view personalized matches.</p>
            ) : personalizedMatches.length ? (
              personalizedMatches.map((match) => (
                <div className="matching-insight-match" key={match.id}>
                  <div>
                    <strong>{match.title || "Internship Opportunity"}</strong>
                    <p>{match.company || "Company not specified"}</p>
                  </div>

                  <span>{formatSimilarity(match.similarity_score)}</span>

                  <button
                    type="button"
                    onClick={() => setSelectedMatch(match)}
                  >
                    Details
                  </button>
                </div>
              ))
            ) : (
              <p>No personalized matches available.</p>
            )}
          </div>
        )}

        {activeInsight === "gaps" && (
          <div className="matching-insight-panel">
            <h3>⌁ Skill Gap Insights</h3>

            {!hasAnalyzed ? (
              <p>Analyze your resume first to view skill gap insights.</p>
            ) : skillGapFrequency.length ? (
              <>
                <p>
                  These skills appear in internship requirements but were not
                  found in the extracted resume skills. Review them and add
                  relevant skills to your resume if you have them.
                </p>

                <div className="matching-gap-list">
                  {skillGapFrequency.map((item) => (
                    <div key={item.name}>
                      <strong>{item.name}</strong>
                      <span>Required by {item.count} internships</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p>No missing skill entries were found in the current results.</p>
            )}
          </div>
        )}
      </section>

      {/* INTERNSHIP MATCH RESULTS */}
      <section className="matching-dashboard-section">
        <div className="matching-results-heading">
          <div>
            <span className="matching-section-tag">OPPORTUNITIES FOR YOU</span>
            <h2>Internship Matches</h2>
            <p>Internships ranked according to your resume similarity.</p>
          </div>

          <span className="matching-results-count">
            {hasAnalyzed ? `${filteredMatches.length} Results` : "Not analyzed"}
          </span>
        </div>

        <div className="matching-filter-bar">
          <div className="matching-filter-search">
            <span>⌕</span>
            <input
              type="text"
              placeholder="Search internship or company..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              disabled={!hasAnalyzed}
            />
          </div>

          <select
            value={scoreFilter}
            onChange={(e) => setScoreFilter(e.target.value)}
            disabled={!hasAnalyzed}
          >
            <option value="all">All Match Scores</option>
            <option value="high">70% and above</option>
            <option value="medium">40% - 69%</option>
            <option value="low">Below 40%</option>
          </select>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            disabled={!hasAnalyzed}
          >
            <option value="all">All Locations</option>
            {locations.map((location) => (
              <option value={location} key={location}>
                {location}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            disabled={!hasAnalyzed}
          >
            <option value="highest">Highest Match</option>
            <option value="lowest">Lowest Match</option>
          </select>
        </div>

        {!hasAnalyzed ? (
          <div className="matching-no-results">
            <span>✧</span>
            <h3>Your internship matches will appear here</h3>
            <p>Select a resume and click Analyze Resume to discover matching opportunities.</p>
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="matching-no-results">
            <span>⌕</span>
            <h3>No matching internships found</h3>
            <p>Try changing your search or filter options.</p>
          </div>
        ) : (
          <div className="matching-results-list">
            {filteredMatches.map((match) => {
              const matchedSkills = getSkills(match.matched_skills);
              const missingSkills = getRequiredSkills(match.missing_skills);
              const workMode = getWorkMode(match);

              return (
                <article className="matching-result-card" key={match.id}>
                  <div className="matching-result-top">
                    <div className="matching-result-title">
                      <h3>{match.title || "Internship Opportunity"}</h3>
                      <p>{match.company || "Company not specified"}</p>
                    </div>

                    <div className="matching-result-score">
                      {formatSimilarity(match.similarity_score)} Match
                    </div>
                  </div>

                  <div className="matching-result-meta">
                    <span>⌖ {match.location || "Location not specified"}</span>
                    <span className="matching-work-mode">{workMode}</span>
                    {match.duration && <span>◷ {match.duration}</span>}
                  </div>

                  <div className="matching-result-skills">
                    <strong>Matched Skills</strong>
                    <div>
                      {matchedSkills.length ? (
                        matchedSkills.map((skill, index) => (
                          <span key={`${skill}-${index}`}>{skill}</span>
                        ))
                      ) : (
                        <small>No matched skills listed</small>
                      )}
                    </div>
                  </div>

                  {missingSkills.length > 0 && (
                    <div className="matching-result-skills matching-missing-skills">
                      <strong>Skills to Improve</strong>
                      <div>
                        {missingSkills.map((skill, index) => (
                          <span key={`${skill}-${index}`}>{skill}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="matching-result-actions">
                    <button
                      type="button"
                      onClick={() => setSelectedMatch(match)}
                    >
                      View Details →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* INTERNSHIP DETAILS MODAL */}
      {selectedMatch && (
        <div
          className="matching-modal-overlay"
          onClick={() => setSelectedMatch(null)}
        >
          <div
            className="matching-details-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="matching-modal-close"
              onClick={() => setSelectedMatch(null)}
              aria-label="Close details"
            >
              ×
            </button>

            <span className="matching-section-tag">INTERNSHIP DETAILS</span>

            <h2>
              {selectedMatch.title || "Internship Opportunity"}
            </h2>

            <p className="matching-modal-company">
              {selectedMatch.company || "Company not specified"}
            </p>

            <div className="matching-modal-score">
              {formatSimilarity(selectedMatch.similarity_score)} Match
            </div>

            <div className="matching-modal-info">
              <div className="matching-detail-block">
                <span>Location</span>
                <strong>{selectedMatch.location || "Not specified"}</strong>
              </div>

              <div className="matching-detail-block">
                <span>Work Mode</span>
                <strong>{getWorkMode(selectedMatch)}</strong>
              </div>

              <div className="matching-detail-block">
                <span>Duration</span>
                <strong>{selectedMatch.duration || "Not specified"}</strong>
              </div>

              <div className="matching-detail-block">
                <span>Stipend</span>
                <strong>
                  {selectedMatch.stipend || "Not specified"}
                </strong>
              </div>
            </div>

            <div className="matching-modal-section">
              <h3>About This Internship</h3>
              <p>
                {selectedMatch.description ||
                  "No additional internship description is available."}
              </p>
            </div>

            <div className="matching-modal-section">
              <h3>Matched Skills</h3>
              <div className="matching-insight-tags">
                {getSkills(selectedMatch.matched_skills).length ? (
                  getSkills(selectedMatch.matched_skills).map((skill, index) => (
                    <span key={`${skill}-${index}`}>{skill}</span>
                  ))
                ) : (
                  <p>No matched skills listed.</p>
                )}
              </div>
            </div>

            <div className="matching-modal-section">
              <h3>Skills to Improve</h3>
              <div className="matching-insight-tags">
                {getSkills(selectedMatch.missing_skills).length ? (
                  getSkills(selectedMatch.missing_skills).map((skill, index) => (
                    <span key={`${skill}-${index}`}>{skill}</span>
                  ))
                ) : (
                  <p>No missing skills listed.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICATION */}
      {notice && (
        <div className="matching-notice">
          <span>{notice}</span>
          <button
            type="button"
            onClick={closeNotice}
            aria-label="Close notification"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
};

export default InternshipMatching;
