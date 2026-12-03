using System.Collections;
using UnityEngine;

namespace CastleBusters
{
    public enum BrickKind { Stone, Timber, Roof, Barrel }

    /// <summary>
    /// Grid-locked destructible castle wall/roof tile. Never falls on its own;
    /// breaks into debris when HP reaches 0, carving open a firing line.
    /// </summary>
    public class DestructibleBrick : MonoBehaviour
    {
        [SerializeField] private TeamSide ownerTeam = TeamSide.Enemy;
        [SerializeField] private BrickKind kind = BrickKind.Stone;
        [SerializeField] private float maxHp = 45f;
        [SerializeField] private int points = 50;

        public TeamSide OwnerTeam => ownerTeam;
        public float MaxHp => maxHp;
        public float CurrentHp { get; private set; }
        public bool IsBroken { get; private set; }

        private Vector3 _baseScale;

        public void Configure(TeamSide team, BrickKind brickKind, float hp, int pts)
        {
            ownerTeam = team;
            kind = brickKind;
            maxHp = hp;
            points = pts;
        }

        private void Awake()
        {
            CurrentHp = maxHp;
            _baseScale = transform.localScale;
        }

        private void Start()
        {
            CurrentHp = maxHp;
            CastleBattleManager.Instance?.RegisterBrick(this);
        }

        public void ApplyDamage(float dmg)
        {
            if (IsBroken || dmg <= 0f) return;
            CurrentHp = Mathf.Max(0f, CurrentHp - dmg);
            CastleBattleManager.Instance?.NotifyDamage(transform.position, Mathf.RoundToInt(dmg));

            if (CurrentHp <= 0f)
                Break();
            else
                StartCoroutine(FlashRoutine());
        }

        private void Break()
        {
            if (IsBroken) return;
            IsBroken = true;

            var pos = transform.position;
            SpawnDebris(pos);

            if (kind == BrickKind.Barrel)
            {
                var cols = Physics.OverlapSphere(pos, 3.2f);
                foreach (var c in cols)
                {
                    var b = c.GetComponent<DestructibleBrick>();
                    if (b != null && b != this) b.ApplyDamage(55f);
                    var u = c.GetComponent<CastleUnit>();
                    if (u != null) u.TakeDamage(45f);
                }
                SynthAudio.Instance?.PlayCannonFire(pos);
                CameraRigController.Instance?.AddShake(0.45f);
            }
            else
            {
                SynthAudio.Instance?.PlayBlockHit(pos, 0.8f);
            }

            if (ownerTeam == TeamSide.Enemy)
                CastleBattleManager.Instance?.AddScore(pos, points);

            CastleBattleManager.Instance?.OnBrickBroken(this);
            Destroy(gameObject);
        }

        private IEnumerator FlashRoutine()
        {
            transform.localScale = _baseScale * 1.08f;
            yield return new WaitForSeconds(0.06f);
            if (!IsBroken) transform.localScale = _baseScale;
        }

        private void SpawnDebris(Vector3 pos)
        {
            var go = new GameObject("BrickDebris");
            go.transform.position = pos;
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.playOnAwake = false;
            main.duration = 0.35f;
            main.loop = false;
            main.startLifetime = 0.45f;
            main.startSpeed = new ParticleSystem.MinMaxCurve(2.5f, 6.5f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.18f, 0.36f);
            main.gravityModifier = 1.2f;
            main.startColor = kind switch
            {
                BrickKind.Timber => Palette.Timber,
                BrickKind.Roof => Palette.Danger,
                BrickKind.Barrel => Palette.Danger,
                _ => Palette.Stone
            };
            var em = ps.emission;
            em.rateOverTime = 0f;
            em.SetBursts(new[] { new ParticleSystem.Burst(0f, 14) });
            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Sphere;
            shape.radius = 0.35f;
            var psr = go.GetComponent<ParticleSystemRenderer>();
            if (psr != null && UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline != null)
                psr.sharedMaterial = UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline.defaultMaterial;
            ps.Play();
            Destroy(go, 1.1f);
        }
    }
}
