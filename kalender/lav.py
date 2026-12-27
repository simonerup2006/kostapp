"""Laver en ugentlig kalenderbegivenhed med alarm for hver ugedag og time. Kør: python3 kalender/lav.py"""
from datetime import date, timedelta
from pathlib import Path

HERE, START = Path(__file__).parent, date(2026, 12, 28)  # en mandag
for wd in range(7):
    for hour in range(8, 22):
        d = (START + timedelta(days=wd)).strftime('%Y%m%d')
        lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kostapp//Maddage//DA', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
                 f'UID:maddag-{wd}-{hour}@kostapp', 'DTSTAMP:20261227T000000Z', f'DTSTART:{d}T{hour:02}0000', f'DTEND:{d}T{hour + 1:02}0000',
                 'RRULE:FREQ=WEEKLY', 'SUMMARY:Maddag: lav mad til de næste dage', 'DESCRIPTION:Åbn Kostapp fra hjemmeskærmen for at se retter og portioner.',
                 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Maddag', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', '']
        (HERE / f'{wd}-{hour}.ics').write_bytes('\r\n'.join(lines).encode())
