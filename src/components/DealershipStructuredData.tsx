export default function DealershipStructuredData() {
  const dealership = {
    '@context': 'https://schema.org',
    '@type': 'AutoDealer',
    name: 'Daily Bazaar',
    description:
      'Daily Bazaar offers quality new and foreign-used vehicles for sale in Nairobi, Kenya, with transparent pricing and honest service.',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Ngong Road',
      addressLocality: 'Nairobi',
      addressRegion: 'Nairobi County',
      addressCountry: 'KE',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: -1.300530,
      longitude: 36.752528,
    },
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
      ],
      opens: '06:00',
      closes: '18:00',
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(dealership).replace(/</g, '\\u003c'),
      }}
    />
  );
}
