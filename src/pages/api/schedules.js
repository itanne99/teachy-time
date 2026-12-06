import createClient from "@/supabase/api"
import { getAppConfig } from "@/services/configService"
import { applyRateLimit } from "@/services/rateLimitService"
import { sanitizeString, validatePositiveInt } from "@/services/validationService"

async function getAuthUserId(supabase) {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return { userId: null, error: 'Unauthorized' };
  }
  return { userId: user.id, error: null };
}

export default async function handler(req, res) {
  if (!(await applyRateLimit(req, res, { limit: 100, windowMs: 60_000 }))) return;

  const { method, body } = req;
  const supabase = createClient(req, res);

  const { userId, error: authError } = await getAuthUserId(supabase);
  if (authError) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  switch (method) {
    case 'POST':
      try {
        const { data, error } = await supabase
          .from('schedules')
          .select('*')
          .eq('user_id', userId)
          .order('name', { ascending: true });

        if (error) throw error;
        res.status(200).json(data);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
      break;

    case 'PUT':
      try {
        const { name } = body
        if (!name) return res.status(400).json({ error: 'Name is required.' })

        const config = await getAppConfig(supabase)
        const sanitizedName = sanitizeString(name, config.max_schedule_name_length)
        if (!sanitizedName) {
          return res.status(400).json({ error: 'Name is required and cannot be empty.' })
        }
        if (name.length > config.max_schedule_name_length) {
          return res.status(400).json({ error: `Schedule name cannot exceed ${config.max_schedule_name_length} characters.` })
        }

        const { data, error } = await supabase
          .from('schedules')
          .insert([{ user_id: userId, name: sanitizedName }])
          .select()
          .single();

        if (error) throw error;
        res.status(201).json(data);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
      break;

    case 'PATCH':
      try {
        const { id, name, is_default } = body
        if (!id || (name === undefined && is_default === undefined)) {
          return res.status(400).json({ error: 'ID and a field to update are required.' })
        }
        if (!validatePositiveInt(id)) return res.status(400).json({ error: 'ID must be a valid positive integer.' })
        if (is_default !== undefined && is_default !== true) {
          return res.status(400).json({ error: 'Cannot unset default directly; set another schedule as default.' })
        }

        const updates = {}
        if (name !== undefined) {
          const config = await getAppConfig(supabase)
          const sanitizedName = sanitizeString(name, config.max_schedule_name_length)
          if (!sanitizedName) {
            return res.status(400).json({ error: 'Name is required and cannot be empty.' })
          }
          if (name.length > config.max_schedule_name_length) {
            return res.status(400).json({ error: `Schedule name cannot exceed ${config.max_schedule_name_length} characters.` })
          }
          updates.name = sanitizedName
        }

        const { data: existingSchedule, error: fetchError } = await supabase
          .from('schedules')
          .select('user_id')
          .eq('id', id)
          .single();

        if (fetchError) {
          if (fetchError.code === 'PGRST116') {
            res.status(404).json({ error: 'Schedule not found.' });
            return;
          }
          throw fetchError;
        }

        if (existingSchedule.user_id !== userId) {
          res.status(403).json({ error: 'Forbidden: You do not own this schedule.' });
          return;
        }

        if (is_default === true) {
          // ponytail: two-step swap; wrap in a Postgres RPC if concurrent default-toggling ever matters
          const { error: unsetError } = await supabase
            .from('schedules')
            .update({ is_default: false })
            .eq('user_id', userId)
            .eq('is_default', true);

          if (unsetError) throw unsetError;
          updates.is_default = true;
        }

        const { data, error } = await supabase
          .from('schedules')
          .update(updates)
          .eq('id', id)
          .select()
          .single();

        if (error) throw error;
        res.status(200).json(data);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
      break;

    case 'DELETE':
      try {
        const { id } = body;
        if (!id) return res.status(400).json({ error: 'ID is required.' });
        if (!validatePositiveInt(id)) return res.status(400).json({ error: 'ID must be a valid positive integer.' });

        const { data: schedule, error: fetchError } = await supabase
          .from('schedules')
          .select('user_id, name, is_default')
          .eq('id', id)
          .single();

        if (fetchError) {
          if (fetchError.code === 'PGRST116') {
            res.status(404).json({ error: 'Schedule not found.' });
            return;
          }
          throw fetchError;
        }

        if (schedule.user_id !== userId) {
          res.status(403).json({ error: 'Forbidden: You do not own this schedule.' });
          return;
        }

        if (schedule.is_default) {
          return res.status(403).json({ error: 'Cannot delete the default schedule.' });
        }

        const { error: deleteError } = await supabase
          .from('schedules')
          .delete()
          .eq('id', id);

        if (deleteError) throw deleteError;
        res.status(200).end();
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
      break;

    default:
      res.setHeader('Allow', ['POST', 'PUT', 'PATCH', 'DELETE']);
      res.status(405).end(`Method ${method} Not Allowed`);
  }
}
