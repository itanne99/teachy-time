import React, { useState, useEffect } from 'react';
import { Modal, Button, Form, Alert, Spinner } from 'react-bootstrap';
import { Clock, Tag, ExclamationTriangle, MusicNoteBeamed, VolumeUp, Bell, Palette, EmojiSmile } from 'react-bootstrap-icons';
import { useAudioStore } from '@/services/stores/useAudioStore';
import { useConfigStore } from '@/services/stores/useConfigStore';
import { PRESET_CHIMES, PRESET_WARNING_CHIMES } from '@/config/chimes';

const PALETTE = [
  '#4582ec', '#02b875', '#f0ad4e', '#d9534f',
  '#6f42c1', '#20c997', '#fd7e14', '#e83e8c',
  '#17a2b8', '#6610f2', '#28a745', '#6c757d',
];

const SUGGESTED_EMOJIS = ['🌅', '✏️', '📚', '🧮', '🔬', '🎨', '🎵', '🏃', '🍽️', '⏰', '🧹', '🚗'];

export const AlterAlarm = ({ show, onHide, onSave, alarm, day, validationError }) => {
  const [currentAlarm, setCurrentAlarm] = useState(alarm)
  const [isLoading, setIsLoading] = useState(false)
  const userSounds = useAudioStore((state) => state.userSounds)
  const defaultSound = useAudioStore((state) => state.defaultSound)
  const warningLeadMinutes = useAudioStore((state) => state.warningLeadMinutes)
  const maxLabelLength = useConfigStore((state) => state.maxLabelLength)

  useEffect(() => {
    setCurrentAlarm(alarm);
  }, [alarm]);

  const handleChange = (field, value) => {
    setCurrentAlarm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async (e) => {
    if (e) {
      e.preventDefault();
    }
    setIsLoading(true);
    await onSave(currentAlarm);
    setIsLoading(false);
  };

  return (
    <Modal show={show} onHide={onHide} centered size="md" enforceFocus={false}>
      <Modal.Header closeButton>
        <Modal.Title className="d-flex align-items-center gap-2">
          <Clock size={20} />
          {currentAlarm?.id ? 'Edit Timer' : 'Add Timer'}
          <span className="text-muted fw-normal fs-6">— {day}</span>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {validationError && (
          <Alert variant="danger" className="d-flex align-items-start gap-2">
            <ExclamationTriangle size={18} className="mt-1 flex-shrink-0" />
            <span>{validationError}</span>
          </Alert>
        )}
        <Form onSubmit={(e) => { handleSave(e); }}>
          <div className="row g-3">
            <div className="col-6">
              <Form.Group controlId="formAlarmStartTime">
                <Form.Label className="small fw-semibold text-muted">
                  <Clock size={14} className="me-1" />
                  Start Time
                </Form.Label>
                <Form.Control
                  type="time"
                  value={currentAlarm?.start_time || ''}
                  onChange={(e) => handleChange('start_time', e.target.value)}
                />
              </Form.Group>
            </div>
            <div className="col-6">
              <Form.Group controlId="formAlarmEndTime">
                <Form.Label className="small fw-semibold text-muted">
                  <Clock size={14} className="me-1" />
                  End Time
                </Form.Label>
                <Form.Control
                  type="time"
                  value={currentAlarm?.end_time || ''}
                  onChange={(e) => handleChange('end_time', e.target.value)}
                />
              </Form.Group>
            </div>
          </div>
          <Form.Group className="mt-3" controlId="formAlarmLabel">
            <Form.Label className="small fw-semibold text-muted">
              <Tag size={14} className="me-1" />
              Label
            </Form.Label>
            <Form.Control
              type="text"
              placeholder="e.g., Math Lesson, Recess, Lunch"
              value={currentAlarm?.label || ''}
              onChange={(e) => handleChange('label', e.target.value)}
              maxLength={maxLabelLength}
            />
          </Form.Group>

          <Form.Group className="mt-3" controlId="formAlarmColor">
            <Form.Label className="small fw-semibold text-muted d-block mb-1">
              <Palette size={14} className="me-1" />
              Block Color
            </Form.Label>
            <div className="d-flex flex-nowrap align-items-center gap-2 overflow-x-auto py-1 px-1">
              <button
                type="button"
                aria-label="No color"
                title="No color"
                aria-pressed={!currentAlarm?.block_color}
                onClick={() => handleChange('block_color', null)}
                className="rounded-circle border-0 p-0 flex-shrink-0 cursor-pointer"
                style={{
                  width: '24px',
                  height: '24px',
                  background: 'linear-gradient(135deg, #ffffff calc(50% - 1.5px), #dc3545 calc(50% - 1.5px), #dc3545 calc(50% + 1.5px), #ffffff calc(50% + 1.5px))',
                  cursor: 'pointer',
                  outline: currentAlarm?.block_color ? '1px solid rgba(0,0,0,0.2)' : '2px solid #212529',
                  outlineOffset: '2px',
                  transition: 'transform 150ms ease',
                }}
              />
              {PALETTE.map((hex) => {
                const isSelected = currentAlarm?.block_color?.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Select color ${hex}`}
                    aria-pressed={isSelected}
                    onClick={() => handleChange('block_color', isSelected ? null : hex)}
                    className="rounded-circle border-0 p-0 flex-shrink-0 cursor-pointer"
                    style={{
                      width: '24px',
                      height: '24px',
                      backgroundColor: hex,
                      cursor: 'pointer',
                      outline: isSelected ? '2px solid #212529' : '1px solid rgba(0,0,0,0.15)',
                      outlineOffset: '2px',
                      transition: 'transform 150ms ease',
                    }}
                  />
                );
              })}
              <input
                type="color"
                aria-label="Custom block color"
                value={currentAlarm?.block_color || '#4582ec'}
                onChange={(e) => handleChange('block_color', e.target.value)}
                className="form-control form-control-color p-0 border-0 flex-shrink-0"
                style={{ width: '26px', height: '26px', cursor: 'pointer' }}
                title="Pick custom color"
              />
            </div>
          </Form.Group>

          <Form.Group className="mt-3" controlId="formAlarmEmoji">
            <Form.Label className="small fw-semibold text-muted d-block mb-1">
              <EmojiSmile size={14} className="me-1" />
              Emoji
            </Form.Label>
            <div className="d-flex flex-wrap align-items-center gap-1 mb-2">
              <button
                type="button"
                aria-label="No emoji"
                title="No emoji"
                aria-pressed={!currentAlarm?.block_emoji}
                onClick={() => handleChange('block_emoji', null)}
                className={`btn btn-sm d-inline-flex align-items-center justify-content-center ${currentAlarm?.block_emoji ? 'btn-outline-secondary' : 'btn-primary'}`}
                style={{ cursor: 'pointer', minWidth: '42px', padding: '4px 6px', height: '38px' }}
              >
                <span
                  className="rounded-circle d-inline-block"
                  aria-hidden="true"
                  style={{
                    width: '22px',
                    height: '22px',
                    background: 'linear-gradient(135deg, #ffffff calc(50% - 1.5px), #dc3545 calc(50% - 1.5px), #dc3545 calc(50% + 1.5px), #ffffff calc(50% + 1.5px))',
                    border: '1px solid rgba(0,0,0,0.2)',
                  }}
                />
              </button>
              {SUGGESTED_EMOJIS.map((emoji) => {
                const isSelected = currentAlarm?.block_emoji === emoji;
                return (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={`Select emoji ${emoji}`}
                    aria-pressed={isSelected}
                    onClick={() => handleChange('block_emoji', isSelected ? null : emoji)}
                    className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-outline-secondary'}`}
                    style={{ cursor: 'pointer', fontSize: '1.35rem', lineHeight: 1.2, minWidth: '42px', padding: '4px 6px' }}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>
            <Form.Control
              type="text"
              size="sm"
              placeholder="Or type/paste an emoji"
              value={currentAlarm?.block_emoji || ''}
              onChange={(e) => handleChange('block_emoji', e.target.value || null)}
              maxLength={16}
            />
          </Form.Group>

          <Form.Group className="mt-3" controlId="formAlarmSound">
            <Form.Label className="small fw-semibold text-muted">
              <MusicNoteBeamed size={14} className="me-1" />
              Play Sound
            </Form.Label>
            <div className="d-flex align-items-center gap-2">
              <Form.Check
                type="checkbox"
                label="Enable sound"
                checked={!!currentAlarm?.play_sound}
                onChange={(e) => handleChange('play_sound', e.target.checked)}
              />
            </div>
            {currentAlarm?.play_sound && (
              <Form.Select
                className="mt-2"
                value={currentAlarm?.sound_id || "__default__"}
                onChange={(e) => {
                  const val = e.target.value === "__default__" ? null : e.target.value;
                  handleChange('sound_id', val);
                }}
              >
                <option value="__default__">Default ({defaultSound ? "custom" : "wind chimes"})</option>
                <optgroup label="Preset Chimes">
                  {PRESET_CHIMES.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </optgroup>
                {userSounds.length > 0 && (
                  <optgroup label="My Sounds">
                    {userSounds.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </optgroup>
                )}
              </Form.Select>
            )}
          </Form.Group>

          <Form.Group className="mt-3 pt-3 border-top" controlId="formAlarmWarningSound">
            <Form.Label className="small fw-semibold text-muted">
              <Bell size={14} className="me-1" />
              Warning Chime ({currentAlarm?.warning_lead_minutes || warningLeadMinutes} min before end)
            </Form.Label>
            <div className="d-flex align-items-center gap-2">
              <Form.Check
                type="checkbox"
                label="Enable warning chime"
                checked={!!currentAlarm?.play_warning_sound}
                onChange={(e) => handleChange('play_warning_sound', e.target.checked)}
              />
            </div>
            {currentAlarm?.play_warning_sound && (
              <>
                <Form.Select
                  aria-label="Warning chime lead time"
                  className="mt-2"
                  value={currentAlarm?.warning_lead_minutes || ''}
                  onChange={(e) => handleChange('warning_lead_minutes', e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">Default ({warningLeadMinutes} min before end)</option>
                  {[1, 2, 3, 5, 10, 15].map((m) => (
                    <option key={m} value={m}>{m} min before end</option>
                  ))}
                </Form.Select>
                <Form.Select
                className="mt-2"
                value={currentAlarm?.warning_sound_id || "__default__"}
                onChange={(e) => {
                  const val = e.target.value === "__default__" ? null : e.target.value;
                  handleChange('warning_sound_id', val);
                }}
              >
                <option value="__default__">Default warning</option>
                <optgroup label="Warning Chimes">
                  {PRESET_WARNING_CHIMES.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </optgroup>
                <optgroup label="Preset Chimes">
                  {PRESET_CHIMES.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </optgroup>
                {userSounds.length > 0 && (
                  <optgroup label="My Sounds">
                    {userSounds.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </optgroup>
                )}
              </Form.Select>
              </>
            )}
          </Form.Group>
        </Form>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onHide}>
          Cancel
        </Button>
        <Button variant="primary" onClick={handleSave} disabled={isLoading}>
          {isLoading ? (
            <>
              <Spinner as="span" animation="border" size="sm" className="me-2" />
              Saving...
            </>
          ) : (
            'Save Changes'
          )}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};
