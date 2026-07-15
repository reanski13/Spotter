import { supabase } from '../lib/supabase';

export async function sendCoachMessage(message, previousInteractionId = null) {
  if (!message?.trim()) {
    throw new Error('Message is required.');
  }

  const { data, error } = await supabase.functions.invoke('ai-coach', {
    body: { message, previousInteractionId },
  });

  if (error) {
    const serverMessage = error.context?.error || error.message;
    throw new Error(serverMessage || 'Spotter AI is temporarily unavailable. Please try again.');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return {
    reply: data.reply,
    interactionId: data.interactionId ?? null,
  };
}

export async function generateWorkoutPlan({ equipment = '', focus = '' } = {}) {
  const { data, error } = await supabase.functions.invoke('generate-workout', {
    body: { equipment, focus },
  });

  if (error) {
    const serverMessage = error.context?.error || error.message;
    throw new Error(serverMessage || 'Could not generate a workout right now. Please try again.');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return {
    plan: data.plan,
    interactionId: data.interactionId ?? null,
  };
}
