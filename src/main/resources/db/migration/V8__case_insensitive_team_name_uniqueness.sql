-- Prevent duplicate team names that differ only by letter case.
CREATE UNIQUE INDEX ux_teams_name_lower ON teams (lower(name));
