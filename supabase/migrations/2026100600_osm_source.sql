-- Import phase 2: values computed from OpenStreetMap geodata (distances to a
-- pharmacy, grocery, station…). Kept in its own migration: a new enum value
-- cannot be used in the transaction that adds it.

alter type public.attribute_source add value if not exists 'osm';
alter type public.verification_status add value if not exists 'computed';
