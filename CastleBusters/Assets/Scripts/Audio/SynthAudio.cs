using UnityEngine;

namespace CastleBusters
{
    /// <summary>
    /// Synthesizes procedural audio clips and routes playback through a static Music/SFX gain layer.
    /// </summary>
    public class SynthAudio : MonoBehaviour
    {
        public static SynthAudio Instance { get; private set; }

        public static float MusicVol { get; private set; } = 0.7f;
        public static float SFXVol { get; private set; } = 0.85f;

        private AudioSource _ambientSource;
        private AudioSource _uiSource;
        private AudioClip _cannonClip;
        private AudioClip _hitClip;
        private AudioClip _crownClip;
        private AudioClip _stingClip;
        private AudioClip _clickClip;
        private AudioClip _ambientClip;

        private const int SampleRate = 44100;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;

            BuildClips();

            _ambientSource = gameObject.AddComponent<AudioSource>();
            _ambientSource.clip = _ambientClip;
            _ambientSource.loop = true;
            _ambientSource.spatialBlend = 0f;
            _ambientSource.playOnAwake = false;
            ApplyVolumes();
            _ambientSource.Play();

            _uiSource = gameObject.AddComponent<AudioSource>();
            _uiSource.spatialBlend = 0f;
            _uiSource.playOnAwake = false;
        }

        public static void ResetStatics()
        {
            Instance = null;
        }

        public void SetMusicVolume(float v)
        {
            MusicVol = Mathf.Clamp01(v);
            ApplyVolumes();
        }

        public void SetSFXVolume(float v)
        {
            SFXVol = Mathf.Clamp01(v);
            ApplyVolumes();
        }

        private void ApplyVolumes()
        {
            if (_ambientSource != null)
                _ambientSource.volume = 0.25f * MusicVol;
        }

        public void PlayCannonFire(Vector3 pos)
        {
            PlayAtPoint(_cannonClip, pos, 0.9f, Random.Range(0.94f, 1.06f));
        }

        public void PlayBlockHit(Vector3 pos, float strength = 1f)
        {
            float vol = Mathf.Clamp(0.25f + strength * 0.55f, 0.2f, 0.85f);
            PlayAtPoint(_hitClip, pos, vol, Random.Range(0.92f, 1.08f));
        }

        public void PlayCrownBreak(Vector3 pos)
        {
            PlayAtPoint(_crownClip, pos, 0.9f, Random.Range(0.96f, 1.04f));
        }

        public void PlayMilestoneSting()
        {
            if (_uiSource != null && _stingClip != null)
                _uiSource.PlayOneShot(_stingClip, 0.75f * SFXVol);
        }

        public void PlayUiClick()
        {
            if (_uiSource != null && _clickClip != null)
                _uiSource.PlayOneShot(_clickClip, 0.5f * SFXVol);
        }

        private void PlayAtPoint(AudioClip clip, Vector3 pos, float volume, float pitch)
        {
            if (clip == null || SFXVol <= 0.001f) return;
            var go = new GameObject("OneShotSFX");
            go.transform.position = pos;
            var src = go.AddComponent<AudioSource>();
            src.clip = clip;
            src.volume = volume * SFXVol;
            src.pitch = pitch;
            src.spatialBlend = 0.65f;
            src.minDistance = 4f;
            src.maxDistance = 45f;
            src.Play();
            Destroy(go, clip.length / Mathf.Max(0.2f, pitch) + 0.05f);
        }

        private void BuildClips()
        {
            _cannonClip = CreateBoomClip("SFX_Cannon", 0.35f, 130f, 42f);
            _hitClip = CreateSweepClip("SFX_Hit", 0.11f, 520f, 190f);
            _crownClip = CreateSweepClip("SFX_Crown", 0.16f, 880f, 1320f);
            _stingClip = CreateTriadClip("SFX_Sting", new[] { 523.25f, 659.25f, 783.99f }, 0.13f);
            _clickClip = CreateNoiseBurst("SFX_Click", 0.025f);
            _ambientClip = CreateAmbientBed("AMB_Courtyard", 4.0f);
        }

        private static AudioClip CreateSweepClip(string name, float duration, float fStart, float fEnd)
        {
            int count = Mathf.CeilToInt(SampleRate * duration);
            float[] data = new float[count];
            float phase = 0f;
            for (int i = 0; i < count; i++)
            {
                float t = (float)i / count;
                float freq = Mathf.Lerp(fStart, fEnd, t);
                phase += 2f * Mathf.PI * freq / SampleRate;
                float env = FadeEnvelope(i, count) * (1f - t * 0.75f);
                data[i] = Mathf.Sin(phase) * env * 0.65f;
            }
            var clip = AudioClip.Create(name, count, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip CreateBoomClip(string name, float duration, float fStart, float fEnd)
        {
            int count = Mathf.CeilToInt(SampleRate * duration);
            float[] data = new float[count];
            float phase = 0f;
            var rng = new System.Random(42);
            for (int i = 0; i < count; i++)
            {
                float t = (float)i / count;
                float freq = Mathf.Lerp(fStart, fEnd, Mathf.Sqrt(t));
                phase += 2f * Mathf.PI * freq / SampleRate;
                float noise = (float)(rng.NextDouble() * 2.0 - 1.0) * Mathf.Exp(-t * 10f);
                float env = FadeEnvelope(i, count) * Mathf.Exp(-t * 5.5f);
                data[i] = Mathf.Clamp((Mathf.Sin(phase) * 0.7f + noise * 0.45f) * env, -1f, 1f);
            }
            var clip = AudioClip.Create(name, count, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip CreateTriadClip(string name, float[] freqs, float noteLen)
        {
            int noteSamples = Mathf.CeilToInt(SampleRate * noteLen);
            int total = noteSamples * freqs.Length;
            float[] data = new float[total];
            for (int n = 0; n < freqs.Length; n++)
            {
                float phase = 0f;
                int offset = n * noteSamples;
                for (int i = 0; i < noteSamples; i++)
                {
                    float t = (float)i / noteSamples;
                    phase += 2f * Mathf.PI * freqs[n] / SampleRate;
                    float env = FadeEnvelope(i, noteSamples) * (1f - t * 0.35f);
                    data[offset + i] = Mathf.Sin(phase) * env * 0.55f;
                }
            }
            var clip = AudioClip.Create(name, total, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip CreateNoiseBurst(string name, float duration)
        {
            int count = Mathf.CeilToInt(SampleRate * duration);
            float[] data = new float[count];
            var rng = new System.Random(7);
            float prev = 0f;
            for (int i = 0; i < count; i++)
            {
                float t = (float)i / count;
                float raw = (float)(rng.NextDouble() * 2.0 - 1.0);
                prev = Mathf.Lerp(prev, raw, 0.35f);
                data[i] = prev * FadeEnvelope(i, count) * (1f - t) * 0.45f;
            }
            var clip = AudioClip.Create(name, count, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip CreateAmbientBed(string name, float duration)
        {
            int count = Mathf.CeilToInt(SampleRate * duration);
            float[] data = new float[count];
            var rng = new System.Random(101);
            float acc = 0f;
            for (int i = 0; i < count; i++)
            {
                float white = (float)(rng.NextDouble() * 2.0 - 1.0);
                acc = Mathf.Clamp((acc + white * 0.02f) * 0.995f, -0.5f, 0.5f);
                float t = (float)i / count;
                float wind = Mathf.Sin(2f * Mathf.PI * 0.25f * t) * 0.04f;
                data[i] = (acc * 0.35f + wind) * FadeEnvelope(i, count);
            }
            var clip = AudioClip.Create(name, count, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static float FadeEnvelope(int index, int total)
        {
            int fadeSamples = Mathf.Min(total / 4, Mathf.CeilToInt(SampleRate * 0.005f));
            if (fadeSamples <= 0) return 1f;
            if (index < fadeSamples) return (float)index / fadeSamples;
            int tail = total - 1 - index;
            if (tail < fadeSamples) return (float)tail / fadeSamples;
            return 1f;
        }
    }
}
