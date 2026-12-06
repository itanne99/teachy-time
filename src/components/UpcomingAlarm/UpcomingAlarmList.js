import React, { useState, useEffect } from 'react'
import { Card, Stack, Badge } from 'react-bootstrap'
import CommonUtils from '@/services/CommonUtils'
import { Clock, CalendarX, ArrowRight } from 'react-bootstrap-icons'

const isDarkBg = (hex) => {
  if (!hex || !/^#[0-9A-Fa-f]{6}$/.test(hex)) return false
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return (r * 299 + g * 587 + b * 114) / 1000 < 150
}

function UpcomingAlarmList({alarms, className}) {
  const [filteredAlarms, setFilteredAlarms] = useState([]);

  useEffect(() => {
    const filterAndSortAlarms = () => {
      const now = new Date();

      const upcoming = alarms
        .filter(alarm => {
          const [startHour, startMinute] = alarm.start_time.split(':').map(Number);
          const alarmStartTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), startHour, startMinute, 0);
          return now < alarmStartTime;
        })
        .sort((a, b) => a.start_time.localeCompare(b.start_time));
      setFilteredAlarms(upcoming);
    };

    filterAndSortAlarms();
    const interval = setInterval(filterAndSortAlarms, 1 * 1000);

    return () => clearInterval(interval);
  }, [alarms]);

  const getDuration = (alarm) => {
    const [startHour, startMinute] = alarm.start_time.split(':').map(Number);
    const [endHour, endMinute] = alarm.end_time.split(':').map(Number);
    const startMins = startHour * 60 + startMinute;
    let endMins = endHour * 60 + endMinute;
    if (endMins < startMins) endMins += 24 * 60;
    const duration = endMins - startMins;
    const hours = Math.floor(duration / 60);
    const mins = duration % 60;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  return (
    <Card className={`border-0 shadow-sm d-flex flex-column ${className}`} style={{ width: '100%' }}>
      <Card.Header className="bg-white border-0 py-3 flex-shrink-0">
        <div className="d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center">
            <Clock className="me-2" size={18} style={{ marginTop: "-2px" }} />
            <h5 className="fw-bold mb-0">Upcoming Today</h5>
          </div>
          <Badge bg="light" text="dark" pill>{filteredAlarms.length}</Badge>
        </div>
      </Card.Header>
      <Stack direction="vertical" gap={2} style={{ overflowY: 'auto', overflowX: 'visible' }} className='px-3 pb-3 flex-grow-1'>
        {filteredAlarms.length === 0 ? (
          <Card.Body className="text-center py-5">
            <CalendarX size={48} className="text-muted mb-3" />
            <p className="text-muted mb-0">No more timers for today.</p>
          </Card.Body>
        ) : (
            filteredAlarms.map((alarm, index) => {
              const hasColor = Boolean(alarm.block_color)
              const dark = isDarkBg(alarm.block_color)
              const borderClass = index === 0 ? 'border-primary border-2' : 'border-secondary'
              const nextBadgeBg = dark ? 'light' : 'dark'
              const nextBadgeText = dark ? 'dark' : 'light'
              const durationBg = hasColor && dark ? 'dark' : 'light'
              const durationText = hasColor && dark ? 'light' : 'dark'
              return (
                <Card
                  key={alarm.id}
                  data-bs-theme={hasColor ? (dark ? 'dark' : 'light') : undefined}
                  className={`border ${hasColor ? (index === 0 ? 'border-2' : '') : borderClass}`}
                  style={{
                    transition: 'all 200ms ease',
                    borderRadius: 'var(--tt-radius-md)',
                    overflow: 'hidden',
                    ...(hasColor ? { borderColor: alarm.block_color } : {}),
                  }}
                >
                  <Card.Body
                    className="py-2 px-3"
                    style={{
                      backgroundColor: hasColor ? alarm.block_color : 'var(--bs-light)',
                      color: hasColor ? (dark ? '#ffffff' : '#1a1a1a') : undefined,
                    }}
                  >
                    {index === 0 && (
                      <Badge
                        bg={hasColor ? nextBadgeBg : 'primary'}
                        text={hasColor ? nextBadgeText : undefined}
                        pill
                        className="mb-2"
                        style={{ fontSize: '0.65rem' }}
                      >
                        <ArrowRight size={10} className="me-1" />
                        Next
                      </Badge>
                    )}
                    <div className='d-flex justify-content-between align-items-center'>
                      <div className={hasColor ? 'fw-bold' : 'fw-bold text-primary'}>{CommonUtils.formatTime(alarm.start_time)}</div>
                      <div className="d-flex align-items-center gap-2">
                        <Badge
                          bg={durationBg}
                          text={durationText}
                          className={`small ${hasColor ? 'bg-opacity-50' : ''}`}
                        >
                          {getDuration(alarm)}
                        </Badge>
                        <div className={hasColor ? 'small opacity-75' : 'text-muted small'}>{CommonUtils.formatTime(alarm.end_time)}</div>
                      </div>
                    </div>
                    <div className="fw-semibold mt-1 small">
                      {alarm.block_emoji ? `${alarm.block_emoji} ` : ''}
                      {alarm.label || 'No Label'}
                    </div>
                  </Card.Body>
                </Card>
              )
            })
        )}
      </Stack>
    </Card>
  )
}

export default UpcomingAlarmList
