# GlassNav

Liquid Glass vrstva navigácie: vyhľadávací capsule (Kam · Kedy · Kto) a plávajúci tab bar na mobile.

- Sklo (`mh-glass`) patrí iba sem: horný capsule, tab bar, vyhľadávanie, bottom sheet s filtrami, ovládanie mapy, paywall, toolbar porovnania a odznak na fotke. Obsah nikdy.
- Nad fotkou vždy pridaj `mh-glass-strong`. Bežný `glass-tint` nad rušnou fotkou nedrží kontrast AA.
- Materiál tvoria `glass-tint`, blur `glass-blur` + saturácia `glass-saturate`, okraj `glass-edge` a `shadow-glass` s odleskom hornej hrany.
- „Kto“ znamená vek každého dieťaťa, nie počet osôb.
- Tab bar má 4 položky: Objavuj, Hľadaj, Zoznamy, Profil. Aktívna má farbu `smrek` a svetlejšiu šošovku `glass-edge`.
- Správanie v aplikácii: pri scrolle nadol sa tab bar zmenší na kompaktnú kapsulu a po ťuknutí sa capsule vyhľadávania plynule roztiahne do panelu (morph, pružinová krivka), nie ako nový modál.
- Pri `prefers-reduced-transparency` a bez podpory `backdrop-filter` sa použije `glass-solid`.
- Na jednej obrazovke najviac 3 sklenené vrstvy naraz.
