import type { AdminResortInput } from '../services/api'

// Publicly listed information researched from resort websites and booking listings.
// Unknown prices, availability, policies and unverified room counts are intentionally omitted.
export const kumtaResortDirectory: AdminResortInput[] = [
  {
    name: 'Denissons Beach Resort', accommodationType: 'Resort', city: 'Kumta', locality: 'Baad',
    address: 'Baad, Aghanashini Road, Kumta, Karnataka 581351',
    description: 'Luxury beach resort with rooms and private villas. Published accommodation categories include Club Rooms, Premium Rooms, Premium Superior Rooms, Villas, Pool Villas and a Presidential Villa. Facilities listed by the resort include swimming pool, private beach access, gym, spa, indoor play zone, restaurant, Wi-Fi, yoga and meditation. Contact: +91 63607 55787. Room rates and availability vary by date; confirm directly.',
    imageUrls: [], videoUrls: [], amenities: ['Swimming pool','Private beach access','Gym','Spa','Indoor play zone','Restaurant','Wi-Fi','Yoga','Meditation'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','amenities','roomTypes'], publish: true
  },
  {
    name: 'Aura Ecostay Resorts', accommodationType: 'Resort', city: 'Kumta', locality: 'Kadekodi, Dhareshwar',
    address: 'Kadekodi, Dhareshwar, Kumta, Karnataka 581327',
    description: 'Eco-friendly beachside resort at Kadekodi, Dhareshwar, beside the private Dhareshwar Beach. Officially listed room categories: Classic Room, Signature Room, Suite Room, Deluxe Suite Room and Deluxe Classic Room. Official resort facilities: cozy and spacious rooms, ample parking, 24/7 front desk, swimming pool, free Wi-Fi, room service, power backup and beach access. Reservation: +91 96326 73893 / +91 92428 58188. Email: auraecostay@gmail.com. Official website and reservation enquiry: https://www.auraecostayresorts.com/. Prices and availability are date-dependent; confirm directly. Photo sources: official resort website.',
    imageUrls: ['https://www.auraecostayresorts.com/img/about/1.jpg','https://www.auraecostayresorts.com/img/rooms/classic-room.jpg','https://www.auraecostayresorts.com/img/rooms/signature-room.jpg'], videoUrls: [], amenities: ['Swimming pool','Private Dhareshwar Beach access','Parking','Free Wi-Fi','24/7 front desk','Room service','Power backup','Cozy and spacious rooms'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','photos','videos','amenities','roomTypes','pricing','advancePolicy','googleRating'], publish: true
  },
  {
    name: 'OmBodhi Retreat', accommodationType: 'Resort', city: 'Kumta', locality: 'Baad',
    address: 'Baad, Kumta–Aghanashini Road, Karnataka 581351',
    description: 'Beachfront retreat set in a large natural property. Published accommodation categories include Garden View Cottage, Beach View Cottage, Beach Side Room and Family Studio Room. Facilities listed include restaurant, Wi-Fi, parking, beach recliners, hammocks, balconies and yoga spaces. Meals may be available at the restaurant and are not necessarily included in room rates. Contact: +91 87923 91046 / +91 94494 88956 / +91 89753 20994. Rates vary by date; confirm directly.',
    imageUrls: [], videoUrls: [], amenities: ['Beach access','Restaurant','Wi-Fi','Parking','Beach recliners','Hammocks','Balconies','Yoga spaces'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','amenities','roomTypes'], publish: true
  },
  {
    name: 'Suragi', accommodationType: 'Homestay', city: 'Kumta', locality: 'Kadle',
    address: 'No. 597/1, Bada/Aghanashini Road, Kadle, Kumta, Karnataka 581351',
    description: 'Government of Karnataka Gold Class classified luxury homestay beside Kadle Beach, about 3 km from Kumta town. Official room names: Chaitra, Magha, Pushya and Shravana; four spacious rooms with attached bathrooms, wardrobes and garden-facing balconies. Shared spaces include Soumitri Hajara, dining hall and covered terrace. Officially listed facilities: solar hot water, solar power backup for essential lighting/fans, vegetarian meals (breakfast to dinner; fixed menu), free parking and pre-booked chargeable bus/railway pickup. Official tariff page lists non-AC stay with breakfast and dinner at ₹1,750/person/day on twin share or ₹2,650 single; seasonal non-AC ₹2,250/person. AC (March–June only) ₹2,000/person twin share or ₹3,250 single; seasonal AC ₹2,750/person. Check-in 12:00; check-out 11:00. Official policy: full refund for cancellations more than 15 days before check-in; no refund within 15 days. 100% payment during booking; confirm current rates and terms before payment. Contact: +91 98454 43128 / +91 98453 74101. Email: stay@suragi.in. Website, tariff and booking enquiry: https://suragi.in/ and https://suragi.in/tariff-availability/. Official gallery: https://suragi.in/. Photos need owner-approved downloadable originals before Saha-yak hosts them.',
    imageUrls: [], videoUrls: [], amenities: ['Kadle Beach nearby','Four named rooms','Attached bathrooms','Garden-facing balconies','Solar hot water','Solar power backup','Vegetarian meals','Free parking','Chargeable pre-booked railway/bus pickup','Terrace','Dining hall'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','photos','videos','amenities','roomTypes','pricing','advancePolicy','googleRating'], publish: true
  },
  {
    name: '5 Mile Beach Resort', accommodationType: 'Beach Stay', city: 'Kumta', locality: 'Holangadde',
    address: 'Holangadde Grama, Kumta Taluk, Karnataka 581351',
    description: 'Beach resort offering Swiss tent-style accommodation. Published facilities include parking, Wi-Fi, breakfast, toiletries, 24-hour reception and room service. Activities mentioned include volleyball, cricket, bonfire on request, dolphin viewing subject to weather and boat trips subject to conditions. Contact details and current rates should be confirmed with the property.',
    imageUrls: [], videoUrls: [], amenities: ['Beach access','Swiss tents','Parking','Wi-Fi','Breakfast','24-hour reception','Room service','Volleyball','Cricket','Bonfire on request'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','amenities','roomTypes'], publish: true
  },
  {
    name: 'Sands Stone Resorts', accommodationType: 'Resort', city: 'Kumta', locality: 'Baad',
    address: 'Baad Beach Road 4, Baad, Kumta, Karnataka 581351',
    description: 'Beachside resort listing. Public accommodation listings describe restaurant, bar/lounge, garden, sun terrace, beach access, parking and room service. Contact: +91 95133 83856. Confirm room categories, AC configuration, current tariffs and availability directly.',
    imageUrls: [], videoUrls: [], amenities: ['Beach access','Restaurant','Bar/lounge','Garden','Sun terrace','Parking','Room service'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','amenities'], publish: true
  },
  {
    name: 'Sandy Shores Beachstay', accommodationType: 'Beach Stay', city: 'Kumta', locality: 'Birkodi, Kagal, Nirvana Beach',
    address: 'Nirvana Beach, Birkodi, Kagal Post, Kumta, Karnataka 581351',
    description: 'Beachstay offering Beach View Rooms, Hill View Rooms and Tent Rooms. Published details describe non-AC rooms with attached bathrooms and tent accommodation with common bathrooms. Facilities include a beach-facing restaurant, hammocks, parking and cab facility. Activities mentioned include beach walks, trekking, boat rides and kayaking. Restaurant timings published on the website: 8 AM–11 PM. Contact: +91 63645 43579 / +91 96866 44222. Email: sandyshoresbeachstay@gmail.com. Rates vary; confirm directly.',
    imageUrls: [], videoUrls: [], amenities: ['Beach-facing restaurant','Hammocks','Parking','Cab facility','Beach walks','Trekking','Boat rides','Kayaking'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','amenities','roomTypes'], publish: true
  },
  {
    name: 'Alexa Beach Resort', accommodationType: 'Beach Stay', city: 'Kumta', locality: 'Holangadde',
    address: 'SY No. 587, Hissa 3, Holangadde Village, Kadle Beach Road, Kumta',
    description: 'Private beach resort listing with accommodation options described as tent rooms, non-AC rooms, AC rooms, dormitory and five-sharing rooms. Public listing mentions food service, room service and geyser. Contact: +91 81057 17233. Verify current room availability, exact facilities and date-specific tariffs directly.',
    imageUrls: [], videoUrls: [], amenities: ['Beach access','Food service','Room service','Geyser'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','amenities','roomTypes'], publish: true
  },
  {
    name: 'Ale Beach Resort', accommodationType: 'Beach Stay', city: 'Kumta', locality: 'Hubbangeri',
    address: 'College Road, Hubbangeri, Kumta, Karnataka 581351',
    description: 'Beach resort listing. Public booking descriptions mention AC rooms, private bathrooms, beach access, parking and food service. Contact: +91 88678 46040. Confirm room inventory, prices, check-in/out and current facilities directly.',
    imageUrls: [], videoUrls: [], amenities: ['Beach access','AC rooms','Private bathrooms','Parking','Food service'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','amenities','roomTypes'], publish: true
  },
  {
    name: 'Kurma – A Private Beach', accommodationType: 'Villa', city: 'Kumta', locality: 'Kumta coastal area',
    address: 'Kumta coastal area, Uttara Kannada, Karnataka',
    description: 'Private beach luxury stay. Its website describes a three-room property, private beach, sea-view deck, Wi-Fi, in-room safe, rain shower, parking and outdoor dining. Seafood and local cuisine are mentioned. The website has displayed weekday and weekend tariffs, but these must be reconfirmed before booking. Confirm contact, exact address, inclusions and current tariff directly.',
    imageUrls: [], videoUrls: [], amenities: ['Private beach','Sea-view deck','Wi-Fi','In-room safe','Rain shower','Parking','Outdoor dining','Seafood'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','amenities','roomTypes'], publish: true
  },
  {
    name: 'Aghanashini River Retreats', accommodationType: 'Homestay', city: 'Kumta', locality: 'Manaki, Maneer',
    address: 'Manaki, Maneer, Kumta, Karnataka 581343',
    description: 'Riverside retreat near the Aghanashini River. Public website information mentions a restaurant, water activities and fishing. Activities described include boating, kayaking, paddleboarding, shellfish experiences and guided nature activities. Nearby attractions include Mirjan Fort, Yana and Gokarna. Contact: +91 97425 80397. Email: ag.riverretreats@gmail.com. Confirm room types, occupancy and current prices directly.',
    imageUrls: [], videoUrls: [], amenities: ['Riverside setting','Restaurant','Boating','Kayaking','Paddleboarding','Fishing','Nature activities'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','amenities'], publish: true
  },
  {
    name: 'Prakruthi Beach Side Resort', accommodationType: 'Beach Stay', city: 'Kumta', locality: 'Nirvana Beach Road',
    address: 'Nirvana Beach Road, Kumta, Karnataka',
    description: 'Beachside accommodation listed with Standard Double Room and Quadruple Room options. Public listing describes private bathrooms, parking and family rooms. Room dimensions and occupancy shown in third-party listings may vary; confirm current room details and tariffs directly.',
    imageUrls: [], videoUrls: [], amenities: ['Beach access','Private bathrooms','Parking','Family rooms'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','amenities','roomTypes'], publish: true
  },
  {
    name: 'Te Amo Boutique Stays', accommodationType: 'Cottage', city: 'Kumta', locality: 'Mangodlu, Holangadde',
    address: 'Mangodlu Beach, Holangadde, Kumta, Karnataka',
    description: 'Boutique beach stay with accommodation/package names advertised as European Royal Cottage, Boutique Casa and Oriental Royal Cottages. Published package descriptions mention Wi-Fi, TV, meals, swimming pool, carrom and badminton, with vegetarian and non-vegetarian meal options. Published package prices have different bases and inclusions; confirm the current tariff and occupancy directly before booking.',
    imageUrls: [], videoUrls: [], amenities: ['Beach access','Wi-Fi','TV','Meals','Swimming pool','Carrom','Badminton'],
    advancePercentage: 0, customerVisibleFields: ['name','description','location','amenities','roomTypes'], publish: true
  }
]
