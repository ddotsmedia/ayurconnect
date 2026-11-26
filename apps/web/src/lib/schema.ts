const BASE_URL = "https://ayurconnect.com";

export function org() {
  return {
    "@type": "MedicalOrganization",
    "@id": `${BASE_URL}/#org`,
    name: "AyurConnect",
    url: BASE_URL,
    logo: `${BASE_URL}/logo.png`,
    email: "info@ayurconnect.com",
    telephone: "+971509379212",
    medicalSpecialty: "Ayurveda",
    areaServed: ["Kerala", "United Arab Emirates"],
    parentOrganization: {
      "@type": "Organization",
      name: "Ddotsmedia Technologies LLC",
    },
    sameAs: [
      "https://www.youtube.com/@vaidyasala",
      "https://www.facebook.com/ayurconnect",
      "https://www.instagram.com/ayurconnect",
      "https://www.linkedin.com/company/ayurconnect",
    ],
  };
}

export function website() {
  return {
    "@type": "WebSite",
    "@id": `${BASE_URL}/#website`,
    url: BASE_URL,
    name: "AyurConnect",
    inLanguage: ["en-IN", "ml-IN"],
    publisher: { "@id": `${BASE_URL}/#org` },
    potentialAction: {
      "@type": "SearchAction",
      target: `${BASE_URL}/doctors?q={query}`,
      "query-input": "required name=query",
    },
  };
}

export function siteGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [org(), website()],
  };
}

export function physician(doc) {
  return {
    "@context": "https://schema.org",
    "@type": "Physician",
    "@id": `${BASE_URL}/doctors/${doc.slug}#physician`,
    name: doc.name,
    url: `${BASE_URL}/doctors/${doc.slug}`,
    image: doc.image ?? undefined,
    medicalSpecialty: doc.specialty ?? "Ayurveda",
    ...(doc.credential && {
      hasCredential: {
        "@type": "EducationalOccupationalCredential",
        credentialCategory: doc.credential,
      },
    }),
    ...(doc.registrationNumber && {
      identifier: {
        "@type": "PropertyValue",
        propertyID: doc.registrationBody ?? "TCISM",
        value: doc.registrationNumber,
      },
    }),
    ...(doc.city && {
      address: {
        "@type": "PostalAddress",
        addressLocality: doc.city,
        addressRegion: doc.state ?? undefined,
        addressCountry: doc.country ?? "IN",
      },
    }),
    availableService: {
      "@type": "MedicalTherapy",
      name: "Online Ayurveda consultation",
    },
    isAcceptingNewPatients: doc.isAcceptingNewPatients ?? true,
    memberOf: { "@id": `${BASE_URL}/#org` },
  };
}

export function medicalWebPage(cond) {
  const treatments =
    cond.treatments?.map((t) => ({ "@type": "MedicalTherapy", name: t })) ?? [];
  return {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    url: `${BASE_URL}/conditions/${cond.slug}`,
    ...(cond.lastReviewed && { lastReviewed: cond.lastReviewed }),
    ...(cond.reviewerName && {
      reviewedBy: {
        "@type": "Physician",
        name: cond.reviewerName,
        url: cond.reviewerSlug ? `${BASE_URL}/doctors/${cond.reviewerSlug}` : undefined,
      },
    }),
    ...(cond.authorName && {
      author: { "@type": "Person", name: cond.authorName },
    }),
    about: {
      "@type": "MedicalCondition",
      name: cond.conditionName,
      ...(cond.alternateNames?.length && { alternateName: cond.alternateNames }),
      ...(treatments.length && { possibleTreatment: treatments }),
    },
  };
}

export function qaPage(qa) {
  return {
    "@context": "https://schema.org",
    "@type": "QAPage",
    mainEntity: {
      "@type": "Question",
      name: qa.question,
      dateCreated: qa.dateCreated,
      answerCount: 1,
      acceptedAnswer: {
        "@type": "Answer",
        text: qa.answer,
        dateCreated: qa.dateCreated,
        ...(qa.doctorName && {
          author: {
            "@type": "Physician",
            name: qa.doctorCredential ? `${qa.doctorName}, ${qa.doctorCredential}` : qa.doctorName,
            url: qa.doctorSlug ? `${BASE_URL}/doctors/${qa.doctorSlug}` : undefined,
          },
        }),
      },
    },
  };
}

export function faqPage(items) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

export function article(a) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    url: `${BASE_URL}/articles/${a.slug}`,
    headline: a.headline,
    ...(a.datePublished && { datePublished: a.datePublished }),
    ...(a.dateModified && { dateModified: a.dateModified }),
    ...(a.image && { image: a.image }),
    publisher: { "@id": `${BASE_URL}/#org` },
    ...(a.authorName && { author: { "@type": "Person", name: a.authorName } }),
    ...(a.reviewerName && {
      reviewedBy: {
        "@type": "Physician",
        name: a.reviewerName,
        url: a.reviewerSlug ? `${BASE_URL}/doctors/${a.reviewerSlug}` : undefined,
      },
    }),
  };
}

export function breadcrumbs(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${BASE_URL}${item.path}`,
    })),
  };
}

export function hospital(h) {
  return {
    "@context": "https://schema.org",
    "@type": "Hospital",
    "@id": `${BASE_URL}/hospitals/${h.slug}#hospital`,
    name: h.name,
    url: `${BASE_URL}/hospitals/${h.slug}`,
    ...(h.telephone && { telephone: h.telephone }),
    medicalSpecialty: "Ayurveda",
    ...(h.city && {
      address: {
        "@type": "PostalAddress",
        addressLocality: h.city,
        addressRegion: h.state ?? undefined,
        addressCountry: h.country ?? "IN",
      },
    }),
    memberOf: { "@id": `${BASE_URL}/#org` },
  };
}

export function jobPosting(j) {
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    url: `${BASE_URL}/jobs/${j.slug}`,
    title: j.title,
    description: j.description,
    datePosted: j.datePosted,
    validThrough: j.validThrough,
    employmentType: j.employmentType ?? "FULL_TIME",
    hiringOrganization: { "@id": `${BASE_URL}/#org` },
    ...(j.city && {
      jobLocation: {
        "@type": "Place",
        address: {
          "@type": "PostalAddress",
          addressLocality: j.city,
          addressCountry: j.country ?? "IN",
        },
      },
    }),
  };
}
