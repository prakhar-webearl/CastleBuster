using System.Collections;
using UnityEngine;

namespace CastleBusters
{
    public enum TeamSide { Player, Enemy }
    public enum UnitKind { Archer, Bomber, Wrecker }

    /// <summary>
    /// Crew unit stationed on a castle shelf. Kinematic/stable on its shelf so it never tips over on its own.
    /// </summary>
    public class CastleUnit : MonoBehaviour
    {
        [SerializeField] private TeamSide team = TeamSide.Player;
        [SerializeField] private UnitKind unitKind = UnitKind.Archer;
        [SerializeField] private float maxHp = 100f;

        public TeamSide Team => team;
        public UnitKind Kind => unitKind;
        public float MaxHp => maxHp;
        public float CurrentHp { get; private set; }
        public bool IsAlive { get; private set; } = true;
        public Vector3 MuzzlePos => transform.position + new Vector3(team == TeamSide.Player ? 0.65f : -0.65f, 0.25f, 0f);

        private Transform _hpBarFill;
        private GameObject _hpBarRoot;
        private GameObject _selectionArrow;
        private Vector3 _baseScale;
        private float _bobOffset;

        public void Configure(TeamSide side, UnitKind kind, float hp)
        {
            team = side;
            unitKind = kind;
            maxHp = hp;
        }

        private void Awake()
        {
            CurrentHp = maxHp;
            _baseScale = transform.localScale;
            _bobOffset = Random.Range(0f, 6.28f);
        }

        private void Start()
        {
            CurrentHp = maxHp;
            CreateWorldHpBar();
            CreateSelectionArrow();
            CastleBattleManager.Instance?.RegisterUnit(this);
        }

        private void Update()
        {
            if (!IsAlive) return;
            float bob = Mathf.Sin((Time.time + _bobOffset) * 2.8f) * 0.035f;
            transform.localScale = new Vector3(_baseScale.x, _baseScale.y * (1f + bob), _baseScale.z);

            if (_hpBarRoot != null && Camera.main != null)
                _hpBarRoot.transform.rotation = Camera.main.transform.rotation;
        }

        public void SetSelected(bool selected)
        {
            if (_selectionArrow != null)
                _selectionArrow.SetActive(selected && IsAlive);
        }

        public void TakeDamage(float amount)
        {
            if (!IsAlive || amount <= 0f) return;
            CurrentHp = Mathf.Max(0f, CurrentHp - amount);
            UpdateHpBar();
            CastleBattleManager.Instance?.NotifyDamage(transform.position + Vector3.up * 0.8f, Mathf.RoundToInt(amount));
            StartCoroutine(HitPopRoutine());

            if (CurrentHp <= 0f)
                Die();
        }

        public BattleProjectile Fire(Vector3 velocity, Material projMat)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            go.name = $"Proj_{unitKind}";
            go.transform.position = MuzzlePos;

            float size = unitKind switch
            {
                UnitKind.Archer => 0.32f,
                UnitKind.Bomber => 0.52f,
                _ => 0.68f
            };
            go.transform.localScale = Vector3.one * size;
            if (projMat != null)
                go.GetComponent<MeshRenderer>().sharedMaterial = projMat;

            var rb = go.AddComponent<Rigidbody>();
            rb.mass = unitKind == UnitKind.Wrecker ? 4f : 2f;
            rb.collisionDetectionMode = CollisionDetectionMode.ContinuousDynamic;
            rb.constraints = RigidbodyConstraints.FreezePositionZ;
            rb.linearVelocity = velocity;

            var proj = go.AddComponent<BattleProjectile>();
            proj.Initialize(team, unitKind);

            // Never collide with own castle walls/units when firing out
            var projCol = go.GetComponent<Collider>();
            if (projCol != null && transform.root != null)
            {
                foreach (var c in transform.root.GetComponentsInChildren<Collider>())
                {
                    if (c != null && c != projCol)
                        Physics.IgnoreCollision(projCol, c, true);
                }
            }

            SynthAudio.Instance?.PlayCannonFire(MuzzlePos);
            CameraRigController.Instance?.AddShake(0.2f);
            return proj;
        }

        private void Die()
        {
            if (!IsAlive) return;
            IsAlive = false;
            SetSelected(false);
            SpawnDeathBurst();
            SynthAudio.Instance?.PlayCrownBreak(transform.position);
            CameraRigController.Instance?.AddShake(0.35f);
            CastleBattleManager.Instance?.OnUnitDied(this);
            Destroy(gameObject);
        }

        private IEnumerator HitPopRoutine()
        {
            transform.localScale = _baseScale * 1.2f;
            yield return new WaitForSeconds(0.08f);
            if (IsAlive) transform.localScale = _baseScale;
        }

        private void CreateWorldHpBar()
        {
            _hpBarRoot = new GameObject("HPBar");
            _hpBarRoot.transform.SetParent(transform, false);
            _hpBarRoot.transform.localPosition = new Vector3(0f, 1.05f, -0.95f);

            var bg = GameObject.CreatePrimitive(PrimitiveType.Quad);
            var bgCol = bg.GetComponent<Collider>();
            if (bgCol != null) { bgCol.enabled = false; Destroy(bgCol); }
            bg.transform.SetParent(_hpBarRoot.transform, false);
            bg.transform.localScale = new Vector3(1.1f, 0.16f, 1f);
            bg.GetComponent<MeshRenderer>().material.color = Palette.UiPanel;

            var fill = GameObject.CreatePrimitive(PrimitiveType.Quad);
            var fillCol = fill.GetComponent<Collider>();
            if (fillCol != null) { fillCol.enabled = false; Destroy(fillCol); }
            fill.transform.SetParent(_hpBarRoot.transform, false);
            fill.transform.localPosition = new Vector3(0f, 0f, -0.02f);
            fill.transform.localScale = new Vector3(1.02f, 0.11f, 1f);
            fill.GetComponent<MeshRenderer>().material.color = team == TeamSide.Player ? Palette.PlayerTeam : Palette.EnemyTeam;
            _hpBarFill = fill.transform;
        }

        private void UpdateHpBar()
        {
            if (_hpBarFill == null) return;
            float ratio = Mathf.Clamp01(CurrentHp / Mathf.Max(1f, maxHp));
            _hpBarFill.localScale = new Vector3(1.02f * ratio, 0.11f, 1f);
            _hpBarFill.localPosition = new Vector3(-(1f - ratio) * 0.51f, 0f, -0.02f);
        }

        private void CreateSelectionArrow()
        {
            _selectionArrow = GameObject.CreatePrimitive(PrimitiveType.Cube);
            _selectionArrow.name = "SelectionArrow";
            var col = _selectionArrow.GetComponent<Collider>();
            if (col != null) { col.enabled = false; Destroy(col); }
            _selectionArrow.transform.SetParent(transform, false);
            _selectionArrow.transform.localPosition = new Vector3(0f, 1.45f, -0.95f);
            _selectionArrow.transform.localRotation = Quaternion.Euler(0f, 0f, 45f);
            _selectionArrow.transform.localScale = new Vector3(0.32f, 0.32f, 0.15f);
            _selectionArrow.GetComponent<MeshRenderer>().material.color = Palette.Accent;
            _selectionArrow.SetActive(false);
        }

        private void SpawnDeathBurst()
        {
            var go = new GameObject("UnitBurst");
            go.transform.position = transform.position;
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.playOnAwake = false;
            main.duration = 0.4f;
            main.loop = false;
            main.startLifetime = 0.5f;
            main.startSpeed = new ParticleSystem.MinMaxCurve(3f, 7f);
            main.startSize = new ParticleSystem.MinMaxCurve(0.2f, 0.4f);
            main.startColor = new ParticleSystem.MinMaxGradient(
                team == TeamSide.Player ? Palette.PlayerTeam : Palette.EnemyTeam, Palette.Accent);
            var em = ps.emission;
            em.rateOverTime = 0f;
            em.SetBursts(new[] { new ParticleSystem.Burst(0f, 22) });
            var shape = ps.shape;
            shape.shapeType = ParticleSystemShapeType.Sphere;
            shape.radius = 0.4f;
            var psr = go.GetComponent<ParticleSystemRenderer>();
            if (psr != null && UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline != null)
                psr.sharedMaterial = UnityEngine.Rendering.GraphicsSettings.currentRenderPipeline.defaultMaterial;
            ps.Play();
            Destroy(go, 1.2f);
        }
    }
}
