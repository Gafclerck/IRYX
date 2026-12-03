"""Deterministic, programmatically generated demo evidence for Story 9.3.

The fixtures are intentionally small, synthetic, and reproducible: no opaque
binary blob is versioned in the repository. The EVTX fixture is a real binary
EVTX container (file header, chunk, records, binary XML template) that
``python-evtx`` and ``EvtxParserTool`` can parse without mocks.
"""

from __future__ import annotations

import binascii
import struct
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from functools import lru_cache

EVTX_CHUNK_SIZE = 0x10000
EVTX_FILE_HEADER_SIZE = 0x1000
EVTX_RECORD_HEADER_SIZE = 0x18
EVTX_TEMPLATE_ID = 1
EVTX_NAMESPACE = "http://schemas.microsoft.com/win/2004/08/events/event"

SECURITY_EVTX_NAME = "Security.evtx"
POWERSHELL_PREFETCH_NAME = "POWERSHELL.EXE-DEMO1234.pf"
EDR_LOG_NAME = "edr_network_events.log"
MEMORY_DUMP_NAME = "MEMORY.DMP"
MEMORY_KERNEL_NAME = "MEMORY_KERNEL.dmp"

CASE_1_TITLE = "Attaque Ransomware Serveur AD"
CASE_1_DESCRIPTION = (
    "Dossier 1 (sans Volatility) : chiffrement ransomware d'un serveur Active Directory, "
    "exécution PowerShell suspecte et journaux réseau/EDR Windows."
)
CASE_2_TITLE = "Test 2 — Minidump Applicatif Partiel (MDMP)"
CASE_2_DESCRIPTION = (
    "Dossier 2 (avec minidump partiel MDMP incompatible Volatility 3) : permet d'observer "
    "le comportement des modèles LLM et les garde-fous face à un extrait mémoire sans noyau."
)
CASE_3_TITLE = "Test 3 — Image Mémoire Noyau (Volatility 3)"
CASE_3_DESCRIPTION = (
    "Dossier 3 (avec dump mémoire noyau PAGEDU64 compatible Volatility 3) : permet de "
    "valider l'extraction réelle des processus et lignes de commande via analyze_memory."
)

# 2026-11-24 02:14:22 UTC, the synthetic PowerShell execution timestamp.
_PREFETCH_LAST_RUN = datetime(2026, 11, 24, 2, 14, 22, tzinfo=UTC)
_PREFETCH_VOLUME_CREATION = datetime(2026, 11, 20, 9, 30, 0, tzinfo=UTC)


@dataclass(frozen=True, slots=True)
class DemoEvidence:
    """One deterministic evidence fixture ready to be written and sealed."""

    original_name: str
    description: str
    content: bytes


@dataclass(frozen=True, slots=True)
class DemoCaseSpec:
    """One demonstration investigation case and its deterministic evidences."""

    title: str
    description: str
    evidences: tuple[DemoEvidence, ...]


def _filetime(timestamp: datetime) -> int:
    """Convert a timezone-aware datetime to a Windows FILETIME integer."""
    return (int(timestamp.timestamp()) + 11_644_473_600) * 10_000_000 + timestamp.microsecond * 10


def _utf16(value: str) -> bytes:
    return value.encode("utf-16-le")


def _wstring_value(value: str) -> bytes:
    """Encode a literal BXml WSTRING value node."""
    return b"\x05\x01" + struct.pack("<H", len(value)) + _utf16(value)


def _substitution(index: int, value_type: int = 0x01) -> bytes:
    """Encode a BXml normal substitution referencing a record substitution slot."""
    return b"\x0d" + struct.pack("<H", index) + bytes([value_type])


class _EvtxChunkBuilder:
    """Minimal EVTX chunk writer sufficient for python-evtx and IRYX tools.

    Layout produced:
      * 4 KiB file header (``ElfFile\\x00``)
      * 64 KiB chunk (``ElfChnk\\x00``)
      * records starting at chunk offset ``0x200``
      * one resident binary XML template in the first record, reused by the
        following records through a non-resident template instance.
    """

    def __init__(self) -> None:
        self._buffer = bytearray(EVTX_CHUNK_SIZE)
        self._cursor = 0x200
        self._string_offsets: list[int] = []
        self._template_offset: int | None = None
        self._record_offsets: list[int] = []

    def _write(self, data: bytes) -> int:
        end = self._cursor + len(data)
        if end > EVTX_CHUNK_SIZE:
            raise ValueError("Le contenu EVTX de démonstration dépasse un chunk de 64 Kio.")
        offset = self._cursor
        self._buffer[offset:end] = data
        self._cursor = end
        return offset

    def _add_name_string(self, name: str) -> int:
        offset = self._cursor
        self._write(struct.pack("<IHH", 0, 0, len(name)))
        self._write(_utf16(name))
        self._write(b"\x00\x00")
        self._string_offsets.append(offset)
        return offset

    def _open_element(
        self,
        name: str,
        attributes: list[tuple[str, bytes]] | None = None,
        *,
        empty: bool = False,
    ) -> None:
        attributes = attributes or []
        offset = self._cursor
        tag_length = 15 if attributes else 11
        header = bytearray(tag_length)
        header[0] = 0x01 | ((0x04 if attributes else 0x00) << 4)
        struct.pack_into("<I", header, 7, offset + tag_length)
        self._write(bytes(header))
        self._add_name_string(name)
        for attribute_name, attribute_value in attributes:
            self._write_attribute(attribute_name, attribute_value)
        self._write(b"\x03" if empty else b"\x02")

    def _write_attribute(self, name: str, value: bytes) -> None:
        offset = self._cursor
        header = bytearray(5)
        header[0] = 0x06
        struct.pack_into("<I", header, 1, offset + 5)
        self._write(bytes(header))
        self._add_name_string(name)
        self._write(value)

    def _close_element(self) -> None:
        self._write(b"\x04")

    def _element_with_value(self, name: str, value: bytes) -> None:
        self._open_element(name)
        self._write(value)
        self._close_element()

    def _write_template(self) -> None:
        """Write the resident template definition and remember its offset."""
        template_offset = self._cursor
        self._template_offset = template_offset
        self._write(struct.pack("<I", 0))  # next template offset
        # python-evtx reads the GUID at offset 4, overlapping the template id.
        self._write(struct.pack("<I", EVTX_TEMPLATE_ID) + b"\x00" * 12)
        data_length_offset = self._cursor
        self._write(struct.pack("<I", 0))  # data length placeholder
        content_start = self._cursor

        self._open_element("Event", [("xmlns", _wstring_value(EVTX_NAMESPACE))])
        self._open_element("System")
        self._open_element("Provider", [("Name", _substitution(0))], empty=True)
        self._element_with_value("EventID", _substitution(1))
        self._element_with_value("Level", _substitution(2))
        self._element_with_value("Task", _substitution(3))
        self._element_with_value("Opcode", _substitution(4))
        self._element_with_value("Keywords", _substitution(5))
        self._open_element("TimeCreated", [("SystemTime", _substitution(6))], empty=True)
        self._element_with_value("EventRecordID", _substitution(7))
        self._open_element(
            "Execution",
            [("ProcessID", _substitution(8)), ("ThreadID", _substitution(9))],
            empty=True,
        )
        self._element_with_value("Channel", _substitution(10))
        self._element_with_value("Computer", _substitution(11))
        self._open_element("Security", [("UserID", _substitution(12))], empty=True)
        self._close_element()  # System

        self._open_element("EventData")
        for field_name, index in (
            ("SubjectUserName", 13),
            ("TargetUserName", 14),
            ("LogonType", 15),
            ("NewProcessName", 16),
            ("CommandLine", 17),
            ("ProcessId", 18),
        ):
            self._open_element("Data", [("Name", _wstring_value(field_name))])
            self._write(_substitution(index))
            self._close_element()
        self._close_element()  # EventData
        self._close_element()  # Event
        self._write(b"\x00")  # template end-of-stream

        struct.pack_into("<I", self._buffer, data_length_offset, self._cursor - content_start)

    def add_record(
        self,
        record_number: int,
        timestamp: datetime,
        substitutions: list[str],
        *,
        resident_template: bool = False,
    ) -> None:
        record_offset = self._cursor
        self._record_offsets.append(record_offset)
        self._write(b"\x00" * EVTX_RECORD_HEADER_SIZE)

        self._write(b"\x0f\x01\x01\x00")  # start of stream
        if resident_template:
            template_offset = self._cursor + 10
        else:
            if self._template_offset is None:
                raise ValueError("Le template EVTX doit être écrit par le premier enregistrement.")
            template_offset = self._template_offset
        self._write(
            b"\x0c\x00" + struct.pack("<I", EVTX_TEMPLATE_ID) + struct.pack("<I", template_offset)
        )
        if resident_template:
            self._write_template()

        self._write(struct.pack("<I", len(substitutions)))
        for value in substitutions:
            encoded = _utf16(value)
            self._write(struct.pack("<HB", len(encoded), 0x01) + b"\x00")
        for value in substitutions:
            self._write(_utf16(value))

        record_size = self._cursor - record_offset + 4
        struct.pack_into("<I", self._buffer, record_offset, 0x2A2A)
        struct.pack_into("<I", self._buffer, record_offset + 4, record_size)
        struct.pack_into("<Q", self._buffer, record_offset + 8, record_number)
        struct.pack_into("<Q", self._buffer, record_offset + 16, _filetime(timestamp))
        self._write(struct.pack("<I", record_size))

    def _finalize_chunk(self) -> bytes:
        for index, string_offset in enumerate(self._string_offsets):
            next_offset = (
                self._string_offsets[index + 1] if index + 1 < len(self._string_offsets) else 0
            )
            struct.pack_into("<I", self._buffer, string_offset, next_offset)

        if self._string_offsets:
            struct.pack_into("<I", self._buffer, 0x80, self._string_offsets[0])
        if self._template_offset is not None:
            struct.pack_into("<I", self._buffer, 0x180, self._template_offset)

        next_record_offset = self._cursor
        struct.pack_into("<8s", self._buffer, 0x00, b"ElfChnk\x00")
        struct.pack_into("<Q", self._buffer, 0x08, 1)
        struct.pack_into("<Q", self._buffer, 0x10, len(self._record_offsets))
        struct.pack_into("<Q", self._buffer, 0x18, 1)
        struct.pack_into("<Q", self._buffer, 0x20, len(self._record_offsets))
        struct.pack_into("<I", self._buffer, 0x28, 0x200)
        struct.pack_into("<I", self._buffer, 0x2C, self._record_offsets[-1])
        struct.pack_into("<I", self._buffer, 0x30, next_record_offset)
        struct.pack_into(
            "<I",
            self._buffer,
            0x34,
            binascii.crc32(bytes(self._buffer[0x200:next_record_offset])) & 0xFFFFFFFF,
        )
        struct.pack_into(
            "<I",
            self._buffer,
            0x7C,
            binascii.crc32(bytes(self._buffer[0x00:0x78]) + bytes(self._buffer[0x80:0x200]))
            & 0xFFFFFFFF,
        )
        return bytes(self._buffer)

    def to_bytes(self) -> bytes:
        chunk = self._finalize_chunk()
        file_header = bytearray(EVTX_FILE_HEADER_SIZE)
        struct.pack_into("<8s", file_header, 0x00, b"ElfFile\x00")
        struct.pack_into("<Q", file_header, 0x08, 0)
        struct.pack_into("<Q", file_header, 0x10, 0)
        struct.pack_into("<Q", file_header, 0x18, len(self._record_offsets) + 1)
        struct.pack_into("<I", file_header, 0x20, 0x80)
        struct.pack_into("<H", file_header, 0x24, 1)
        struct.pack_into("<H", file_header, 0x26, 3)
        struct.pack_into("<H", file_header, 0x28, EVTX_FILE_HEADER_SIZE)
        struct.pack_into("<H", file_header, 0x2A, 1)
        struct.pack_into("<I", file_header, 0x78, 0)
        struct.pack_into(
            "<I",
            file_header,
            0x7C,
            binascii.crc32(bytes(file_header[0x00:0x78])) & 0xFFFFFFFF,
        )
        return bytes(file_header) + chunk


def _event_substitutions(
    *,
    event_id: str,
    record_id: str,
    timestamp: str,
    subject_user: str,
    target_user: str,
    logon_type: str,
    opcode: str = "0",
    new_process: str = "",
    command_line: str = "",
    process_id: str = "",
) -> list[str]:
    return [
        "Microsoft-Windows-Security-Auditing",
        event_id,
        "0",
        "12544",
        opcode,
        "0x8020000000000000",
        timestamp,
        record_id,
        "4",
        "12",
        "Security",
        "DC01.banque-atlantique.local",
        "S-1-5-18",
        subject_user,
        target_user,
        logon_type,
        new_process,
        command_line,
        process_id,
    ]


@lru_cache(maxsize=1)
def generate_security_evtx() -> bytes:
    """Generate a valid ``Security.evtx`` containing Event IDs 4624 and 4688."""
    builder = _EvtxChunkBuilder()
    builder.add_record(
        1,
        datetime(2026, 11, 24, 2, 13, 7, 123456, tzinfo=UTC),
        _event_substitutions(
            event_id="4624",
            record_id="1",
            timestamp="2026-11-24T02:13:07.123456Z",
            subject_user="SYSTEM",
            target_user="Administrateur",
            logon_type="10",
            opcode="1",
        ),
        resident_template=True,
    )
    builder.add_record(
        2,
        datetime(2026, 11, 24, 2, 14, 22, 654321, tzinfo=UTC),
        _event_substitutions(
            event_id="4688",
            record_id="2",
            timestamp="2026-11-24T02:14:22.654321Z",
            subject_user="Administrateur",
            target_user="Administrateur",
            logon_type="",
            new_process=r"C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe",
            command_line="powershell.exe -NoP -EncodedCommand SQBFAFgA",
            process_id="0x1a2b",
        ),
    )
    builder.add_record(
        3,
        datetime(2026, 11, 24, 2, 16, 3, tzinfo=UTC),
        _event_substitutions(
            event_id="4624",
            record_id="3",
            timestamp="2026-11-24T02:16:03.000000Z",
            subject_user="SYSTEM",
            target_user="svc_backup",
            logon_type="3",
        ),
    )
    return builder.to_bytes()


def _build_scca_prefetch_v30() -> bytes:
    """Build an uncompressed Windows 10 SCCA Prefetch v30 stream."""
    from dissect.target.plugins.os.windows.prefetch import c_prefetch

    executable_name = "POWERSHELL.EXE"
    prefetch_hash = 0xDE401234
    last_run_time = _filetime(_PREFETCH_LAST_RUN)
    previous_runs = [last_run_time - 10_000_000, last_run_time - 20_000_000]
    dlls = [
        r"\DEVICE\HARDDISKVOLUME3\WINDOWS\SYSTEM32\NTDLL.DLL",
        r"\DEVICE\HARDDISKVOLUME3\WINDOWS\SYSTEM32\KERNEL32.DLL",
        r"\DEVICE\HARDDISKVOLUME3\WINDOWS\SYSTEM32\WINDOWSPOWERSHELL\V1.0\POWERSHELL.EXE",
    ]
    volumes = [
        (
            r"\DEVICE\HARDDISKVOLUME3",
            0xA1B2C3D4,
            _filetime(_PREFETCH_VOLUME_CREATION),
        )
    ]

    header = c_prefetch.PREFETCH_HEADER()
    header.version = 30
    header.signature = b"SCCA"
    header.name = executable_name.encode("utf-16-le").ljust(60, b"\x00")
    header.hash = prefetch_hash

    file_info = c_prefetch.FILE_INFORMATION_26()
    file_info.last_run_time = last_run_time
    file_info.run_count = 3
    file_info.last_run_remains = (previous_runs + [0] * 7)[:7]

    metric_struct = c_prefetch.FILE_METRICS_ARRAY_ENTRY_23
    metric_size = 32
    volume_struct = c_prefetch.VOLUME_INFORMATION_30
    volume_size = 96
    file_info_size = 224

    metrics_offset = 84 + file_info_size
    file_info.metrics_array_offset = metrics_offset
    file_info.number_of_file_metrics_entries = len(dlls)

    strings_offset = metrics_offset + (len(dlls) * metric_size)
    file_info.filename_strings_offset = strings_offset

    dll_data = bytearray()
    metrics: list[object] = []
    for dll in dlls:
        metric = metric_struct()
        metric.filename_string_offset = len(dll_data)
        metric.filename_string_number_of_characters = len(dll)
        metrics.append(metric)
        dll_data.extend(dll.encode("utf-16-le"))
    file_info.filename_strings_size = len(dll_data)

    volumes_offset = strings_offset + len(dll_data)
    file_info.volumes_information_offset = volumes_offset
    file_info.number_of_volumes = len(volumes)

    volume_data = bytearray()
    for device_path, serial_number, creation_time in volumes:
        volume = volume_struct()
        volume.creation_time = creation_time
        volume.serial_number = serial_number
        volume.device_path_number_of_characters = len(device_path)
        volume.device_path_offset = volume_size
        volume_data.extend(volume.dumps())
        volume_data.extend(device_path.encode("utf-16-le"))
    file_info.volumes_information_size = len(volume_data)

    total_size = volumes_offset + len(volume_data)
    header.size = total_size

    buffer = bytearray(total_size)
    buffer[0:84] = header.dumps()
    buffer[84 : 84 + file_info_size] = file_info.dumps()
    cursor = metrics_offset
    for metric in metrics:
        buffer[cursor : cursor + metric_size] = metric.dumps()
        cursor += metric_size
    buffer[strings_offset : strings_offset + len(dll_data)] = dll_data
    buffer[volumes_offset : volumes_offset + len(volume_data)] = volume_data
    return bytes(buffer)


@lru_cache(maxsize=1)
def generate_powershell_prefetch() -> bytes:
    """Generate a valid ``POWERSHELL.EXE-DEMO1234.pf`` Prefetch fixture."""
    return _build_scca_prefetch_v30()


@lru_cache(maxsize=1)
def generate_memory_dump_extract() -> bytes:
    """Generate a small, deterministic Windows minidump-style memory extract.

    This is a synthetic extract for demonstration and ingestion only. It is not
    a complete RAM image and cannot be analyzed by Volatility 3 without a real
    memory capture and matching symbols.
    """
    page_size = 4096
    page = bytes((index * 37 + 11) & 0xFF for index in range(page_size))
    memory_ranges = [
        (0xFFFFF80000000000, page_size),
        (0xFFFFF88000000000, page_size),
    ]

    header_size = 32
    directory_rva = header_size
    directory_size = 2 * 12
    system_info_rva = directory_rva + directory_size
    system_info_size = 56
    memory_list_rva = system_info_rva + system_info_size
    memory_list_size = 16 + (len(memory_ranges) * 16)
    memory_data_rva = memory_list_rva + memory_list_size

    header = bytearray(header_size)
    struct.pack_into("<4s", header, 0x00, b"MDMP")
    struct.pack_into("<I", header, 0x04, 0xA793)
    struct.pack_into("<I", header, 0x08, 2)
    struct.pack_into("<I", header, 0x0C, directory_rva)
    struct.pack_into("<I", header, 0x10, 0)
    struct.pack_into("<I", header, 0x14, int(_PREFETCH_LAST_RUN.timestamp()))
    struct.pack_into("<Q", header, 0x18, 0)

    directory = bytearray(directory_size)
    struct.pack_into("<III", directory, 0, 7, system_info_size, system_info_rva)
    struct.pack_into("<III", directory, 12, 9, memory_list_size, memory_list_rva)

    system_info = bytearray(system_info_size)
    struct.pack_into("<H", system_info, 0, 9)  # PROCESSOR_ARCHITECTURE_AMD64
    struct.pack_into("<H", system_info, 2, 6)
    struct.pack_into("<H", system_info, 4, 0)
    struct.pack_into("<B", system_info, 6, 4)
    struct.pack_into("<B", system_info, 7, 1)
    struct.pack_into("<I", system_info, 8, 10)
    struct.pack_into("<I", system_info, 12, 0)
    struct.pack_into("<I", system_info, 16, 19045)
    struct.pack_into("<I", system_info, 20, 2)
    struct.pack_into("<I", system_info, 24, 0)
    struct.pack_into("<H", system_info, 28, 0)
    struct.pack_into("<H", system_info, 30, 0)

    memory_list = bytearray(memory_list_size)
    struct.pack_into("<Q", memory_list, 0, len(memory_ranges))
    struct.pack_into("<Q", memory_list, 8, memory_data_rva)
    for index, (start, size) in enumerate(memory_ranges):
        struct.pack_into("<QQ", memory_list, 16 + (index * 16), start, size)

    return bytes(header) + bytes(directory) + bytes(system_info) + bytes(memory_list) + page + page


@lru_cache(maxsize=1)
def generate_edr_network_log() -> bytes:
    """Generate a deterministic RFC 5424 syslog / key-value EDR log for ``parse_text_logs``."""
    lines = (
        "<134>1 2026-11-24T02:13:07Z DC01.banque-atlantique.local iryx-edr 1420 - - "
        'action="rdp_logon" user="Administrateur" src_ip="10.42.17.88" '
        'logon_type="10" status="success"',
        "<132>1 2026-11-24T02:14:22Z DC01.banque-atlantique.local iryx-edr 6699 - - "
        'action="process_start" user="Administrateur" process="powershell.exe" '
        'cmdline="powershell.exe -NoP -EncodedCommand SQBFAFgA" parent="explorer.exe"',
        "<131>1 2026-11-24T02:14:24Z DC01.banque-atlantique.local iryx-edr 6699 - - "
        'action="outbound_tls" process="powershell.exe" dst_ip="185.220.101.42" '
        'dst_port="443" bytes_out="48120"',
        "<132>1 2026-11-24T02:16:03Z DC01.banque-atlantique.local iryx-edr 4412 - - "
        'action="smb_lateral" user="svc_backup" src_ip="10.42.17.88" '
        'target_host="FS-BACKUP01" share="ADMIN$"',
        "<130>1 2026-11-24T02:17:19Z DC01.banque-atlantique.local iryx-edr 6699 - - "
        'action="mass_rename" user="svc_backup" path="D:\\Shares\\Finance" '
        'extension=".locked" files_affected="1428"',
    )
    return ("\n".join(lines) + "\n").encode("utf-8")


@lru_cache(maxsize=1)
def generate_kernel_memory_dump() -> bytes:
    """Generate a deterministic 64-bit Windows crash dump (``PAGEDU64``) for Volatility 3.

    Calibrated against ISF ``ntkrnlmp.pdb/0292FE5A651143BFA48A2B8936D760B4-1`` (Windows 10
    x64 build 10586) bundled in ``backend/docker/symbols/windows.zip``. Supports offline
    execution of ``windows.info``, ``windows.pslist``, ``windows.pstree``, ``windows.cmdline``,
    ``windows.netscan``, and ``windows.malfind``.
    """
    guid_hex = "0292FE5A651143BFA48A2B8936D760B4"
    pdb_age = 1
    pdb_name = b"ntkrnlmp.pdb\x00"
    page_size = 0x1000
    kva_base = 0xFFFFF80000000000
    mz_pa = 0x9000
    kvo = kva_base + mz_pa
    pml4_pa = 0x1A0000

    # Physical runs within _PHYSICAL_MEMORY_DESCRIPTOR64 (max 43 runs in header).
    runs = (
        (0x000, 0x22),  # Page tables, kernel PE/RSDS, _EPROCESS, user PEB/cmdline, KUSER, strings
        (0x1A0, 0x01),  # PML4 (inside WindowsIntelStacker 0x150000..0x2A0000 scan window)
        (0x256, 0x02),  # NtBuildNumber (KVO + 2414848)
        (0x2CD, 0x02),  # KdDebuggerDataBlock (KVO + 2902624) & KdVersionBlock (KVO + 2903488)
        (0x2E2, 0x07),  # PsActiveProcessHead (KVO + 2986336) & PsLoadedModuleList (KVO + 3009648)
        (0x388, 0x02),  # KeNumberProcessors (KVO + 3666444)
    )
    pages: dict[int, bytearray] = {
        (base_pg + idx) * page_size: bytearray(page_size)
        for base_pg, count in runs
        for idx in range(count)
    }

    def write_pa(pa: int, data: bytes) -> None:
        pg_base = pa & ~0xFFF
        offset = pa & 0xFFF
        if pg_base not in pages or offset + len(data) > page_size:
            raise ValueError(f"Adresse physique non mappée ou hors page : {hex(pa)}")
        pages[pg_base][offset : offset + len(data)] = data

    def pte(pa: int) -> int:
        return (pa & 0x000FFFFFFFFFF000) | 0x63  # Present | Read/Write | Accessed | Dirty

    pdpt_k_pa, pd_k_pa, pt_k0_pa, pt_k1_pa = 0x2000, 0x3000, 0x4000, 0x5000
    pdpt_u_pa, pd_u_pa, pt_u0_pa = 0x6000, 0x7000, 0x8000
    pdpt_ku_pa, pd_ku_pa, pt_ku_pa, kuser_pa = 0x18000, 0x19000, 0x1A000, 0x1B000

    # PML4 entries: user [0], self-ref [0x1ED], KUSER_SHARED_DATA [495], kernel [496]
    write_pa(pml4_pa + 0 * 8, struct.pack("<Q", pte(pdpt_u_pa)))
    write_pa(pml4_pa + 0x1ED * 8, struct.pack("<Q", pte(pml4_pa)))
    write_pa(pml4_pa + 495 * 8, struct.pack("<Q", pte(pdpt_ku_pa)))
    write_pa(pml4_pa + 496 * 8, struct.pack("<Q", pte(pdpt_k_pa)))

    # Kernel virtual space 0xFFFFF800_00000000..0xFFFFF800_003FFFFF
    write_pa(pdpt_k_pa + 0 * 8, struct.pack("<Q", pte(pd_k_pa)))
    write_pa(pd_k_pa + 0 * 8, struct.pack("<Q", pte(pt_k0_pa)))
    write_pa(pd_k_pa + 1 * 8, struct.pack("<Q", pte(pt_k1_pa)))
    for pg_pa in pages:
        pg_idx = pg_pa // page_size
        if pg_idx < 512:
            write_pa(pt_k0_pa + pg_idx * 8, struct.pack("<Q", pte(pg_pa)))
        elif pg_idx < 1024:
            write_pa(pt_k1_pa + (pg_idx - 512) * 8, struct.pack("<Q", pte(pg_pa)))

    # User virtual space 0x00000000_00010000..0x00000000_00015FFF (PEB + CommandLine)
    write_pa(pdpt_u_pa + 0 * 8, struct.pack("<Q", pte(pd_u_pa)))
    write_pa(pd_u_pa + 0 * 8, struct.pack("<Q", pte(pt_u0_pa)))
    for pg_idx in range(0x10, 0x16):
        write_pa(pt_u0_pa + pg_idx * 8, struct.pack("<Q", pte(pg_idx * page_size)))

    # KUSER_SHARED_DATA at 0xFFFFF780_00000000 (PML4[495], PDPT[0], PD[0], PT[0])
    write_pa(pdpt_ku_pa + 0 * 8, struct.pack("<Q", pte(pd_ku_pa)))
    write_pa(pd_ku_pa + 0 * 8, struct.pack("<Q", pte(pt_ku_pa)))
    write_pa(pt_ku_pa + 0 * 8, struct.pack("<Q", pte(kuser_pa)))

    sys_ft = _filetime(_PREFETCH_LAST_RUN)
    write_pa(
        kuser_pa + 20,
        struct.pack("<Iii", sys_ft & 0xFFFFFFFF, sys_ft >> 32, sys_ft >> 32),
    )
    write_pa(kuser_pa + 48, _utf16("C:\\Windows") + b"\x00\x00")
    write_pa(kuser_pa + 608, struct.pack("<I", 10586))  # NtBuildNumber
    write_pa(kuser_pa + 612, struct.pack("<I", 3))  # NtProductType (Server)
    write_pa(kuser_pa + 620, struct.pack("<I", 10))  # NtMajorVersion
    write_pa(kuser_pa + 624, struct.pack("<I", 0))  # NtMinorVersion

    # Minimal kernel PE64 header + RSDS PDB signature
    write_pa(mz_pa, b"MZ")
    write_pa(mz_pa + 0x3C, struct.pack("<I", 0x80))
    write_pa(mz_pa + 0x80, b"PE\x00\x00")
    write_pa(
        mz_pa + 0x84,
        struct.pack("<HHIIIHH", 0x8664, 1, int(_PREFETCH_LAST_RUN.timestamp()), 0, 0, 0xF0, 0x2022),
    )
    write_pa(mz_pa + 0x98, struct.pack("<H", 0x20B))
    write_pa(mz_pa + 0x98 + 0x28, struct.pack("<HH", 10, 0))
    write_pa(mz_pa + 0x98 + 0x38, struct.pack("<I", 0x400000))
    write_pa(
        mz_pa + 0x300,
        b"RSDS" + uuid.UUID(guid_hex).bytes_le + struct.pack("<I", pdb_age) + pdb_name,
    )

    # Kernel globals matching ntkrnlmp.pdb/0292FE5A651143BFA48A2B8936D760B4-1
    write_pa(mz_pa + 2414848, struct.pack("<I", 0xF0000000 | 10586))  # NtBuildNumber
    write_pa(mz_pa + 3666444, struct.pack("<I", 4))  # KeNumberProcessors

    ps_lml_va = kvo + 3009648
    write_pa(mz_pa + 3009648, struct.pack("<QQ", ps_lml_va, ps_lml_va))

    ps_aph_va = kvo + 2986336
    ps_aph_pa = mz_pa + 2986336

    build_lab_pa = 0x1C000
    csd_ver_pa = 0x1C100
    write_pa(build_lab_pa, b"10586.63.amd64fre.th2_release.160104-1513\x00")
    write_pa(csd_ver_pa, struct.pack("<I", 0))

    kdbg_pa = mz_pa + 2902624
    kdbg_va = kvo + 2902624
    write_pa(kdbg_pa + 0x10, b"KDBG")
    write_pa(kdbg_pa + 0x14, struct.pack("<I", 0x380))
    write_pa(kdbg_pa + 24, struct.pack("<Q", kvo))
    write_pa(kdbg_pa + 72, struct.pack("<Q", ps_lml_va))
    write_pa(kdbg_pa + 80, struct.pack("<Q", ps_aph_va))
    write_pa(kdbg_pa + 520, struct.pack("<Q", kva_base + build_lab_pa))  # NtBuildLab
    write_pa(kdbg_pa + 616, struct.pack("<Q", kva_base + csd_ver_pa))  # CmNtCSDVersion

    kdv_pa = mz_pa + 2903488  # KdVersionBlock
    write_pa(kdv_pa + 0, struct.pack("<HH", 15, 10586))
    write_pa(kdv_pa + 12, struct.pack("<H", 0x8664))
    write_pa(kdv_pa + 16, struct.pack("<QQ", kvo, ps_lml_va))

    # Linked _EPROCESS nodes (System -> explorer.exe -> powershell.exe)
    procs = (
        {
            "pa": 0xA000,
            "pid": 4,
            "ppid": 0,
            "name": b"System",
            "peb_pa": None,
            "cmdline": None,
            "ctime": _filetime(_PREFETCH_VOLUME_CREATION),
        },
        {
            "pa": 0xB000,
            "pid": 1420,
            "ppid": 4,
            "name": b"explorer.exe",
            "peb_pa": 0x10000,
            "cmdline": r"C:\Windows\Explorer.EXE",
            "ctime": _filetime(datetime(2026, 11, 24, 2, 11, 40, tzinfo=UTC)),
        },
        {
            "pa": 0xC000,
            "pid": 6699,
            "ppid": 1420,
            "name": b"powershell.exe",
            "peb_pa": 0x12000,
            "cmdline": "powershell.exe -NoP -EncodedCommand SQBFAFgA",
            "ctime": _filetime(_PREFETCH_LAST_RUN),
        },
    )
    active_links_off = 752
    for idx, proc in enumerate(procs):
        prev_va = ps_aph_va if idx == 0 else kva_base + procs[idx - 1]["pa"] + active_links_off
        next_va = (
            ps_aph_va
            if idx == len(procs) - 1
            else kva_base + procs[idx + 1]["pa"] + active_links_off
        )
        pa = proc["pa"]
        write_pa(pa + 0x28, struct.pack("<Q", pml4_pa))  # _KPROCESS.DirectoryTableBase
        write_pa(pa + active_links_off, struct.pack("<QQ", next_va, prev_va))
        write_pa(pa + 744, struct.pack("<Q", proc["pid"]))
        write_pa(pa + 992, struct.pack("<Q", proc["ppid"]))
        write_pa(pa + 1104, proc["name"][:14].ljust(15, b"\x00"))
        write_pa(pa + 1176, struct.pack("<I", 4))
        write_pa(pa + 776, struct.pack("<Q", proc["ctime"]))
        write_pa(pa + 1656, struct.pack("<Q", 0))
        if proc["peb_pa"] is not None and proc["cmdline"] is not None:
            peb_va = proc["peb_pa"]
            params_va = proc["peb_pa"] + 0x800
            cmd_buf_va = proc["peb_pa"] + 0x1000
            write_pa(pa + 1016, struct.pack("<Q", peb_va))
            write_pa(proc["peb_pa"] + 32, struct.pack("<Q", params_va))
            cmd_u16 = _utf16(proc["cmdline"])
            write_pa(params_va + 112, struct.pack("<HH", len(cmd_u16), len(cmd_u16) + 2))
            write_pa(params_va + 120, struct.pack("<Q", cmd_buf_va))
            write_pa(cmd_buf_va, cmd_u16 + b"\x00\x00")

    first_link = kva_base + procs[0]["pa"] + active_links_off
    last_link = kva_base + procs[-1]["pa"] + active_links_off
    write_pa(ps_aph_pa, struct.pack("<QQ", first_link, last_link))

    # Assemble 8 KiB _DUMP_HEADER64 + physical memory pages
    hdr = bytearray(2 * page_size)
    hdr[0:8] = b"PAGEDU64"
    struct.pack_into("<IIQ", hdr, 8, 15, 10586, pml4_pa)
    struct.pack_into("<QQ", hdr, 32, ps_lml_va, ps_aph_va)
    struct.pack_into("<II", hdr, 48, 0x8664, 4)
    struct.pack_into("<Q", hdr, 128, kdbg_va)
    struct.pack_into("<II", hdr, 136, len(runs), sum(cnt for _, cnt in runs))
    for i, (base_pg, cnt) in enumerate(runs):
        struct.pack_into("<QQ", hdr, 152 + i * 16, base_pg, cnt)
    struct.pack_into("<I", hdr, 3992, 1)  # DumpType = Full Dump
    struct.pack_into("<Q", hdr, 4008, sys_ft)

    chunks = [bytes(hdr)]
    for base_pg, cnt in runs:
        for idx in range(cnt):
            chunks.append(bytes(pages[(base_pg + idx) * page_size]))
    return b"".join(chunks)


def build_demo_evidences() -> tuple[DemoEvidence, ...]:
    """Return the primary (no-Volatility) deterministic demo evidence fixtures."""
    return (
        DemoEvidence(
            original_name=SECURITY_EVTX_NAME,
            description="Journal de sécurité Windows contenant les Event IDs 4624 et 4688.",
            content=generate_security_evtx(),
        ),
        DemoEvidence(
            original_name=POWERSHELL_PREFETCH_NAME,
            description="Artefact Prefetch de l'exécution PowerShell malveillante.",
            content=generate_powershell_prefetch(),
        ),
        DemoEvidence(
            original_name=EDR_LOG_NAME,
            description="Journal réseau/EDR horodaté en UTC corrélant RDP, PowerShell et SMB.",
            content=generate_edr_network_log(),
        ),
    )


def build_demo_cases() -> tuple[DemoCaseSpec, ...]:
    """Return three separate demonstration cases isolating Volatility behavior."""
    evtx_fixture = DemoEvidence(
        original_name=SECURITY_EVTX_NAME,
        description="Journal de sécurité Windows contenant les Event IDs 4624 et 4688.",
        content=generate_security_evtx(),
    )
    prefetch_fixture = DemoEvidence(
        original_name=POWERSHELL_PREFETCH_NAME,
        description="Artefact Prefetch de l'exécution PowerShell malveillante.",
        content=generate_powershell_prefetch(),
    )
    return (
        DemoCaseSpec(
            title=CASE_1_TITLE,
            description=CASE_1_DESCRIPTION,
            evidences=(
                evtx_fixture,
                prefetch_fixture,
                DemoEvidence(
                    original_name=EDR_LOG_NAME,
                    description=(
                        "Journal réseau/EDR horodaté en UTC corrélant RDP, PowerShell et SMB."
                    ),
                    content=generate_edr_network_log(),
                ),
            ),
        ),
        DemoCaseSpec(
            title=CASE_2_TITLE,
            description=CASE_2_DESCRIPTION,
            evidences=(
                evtx_fixture,
                prefetch_fixture,
                DemoEvidence(
                    original_name=MEMORY_DUMP_NAME,
                    description=(
                        "Extrait synthétique de minidump applicatif (MDMP) sans espace noyau."
                    ),
                    content=generate_memory_dump_extract(),
                ),
            ),
        ),
        DemoCaseSpec(
            title=CASE_3_TITLE,
            description=CASE_3_DESCRIPTION,
            evidences=(
                evtx_fixture,
                prefetch_fixture,
                DemoEvidence(
                    original_name=MEMORY_KERNEL_NAME,
                    description=(
                        "Dump mémoire noyau Windows 10 x64 (PAGEDU64) compatible Volatility 3."
                    ),
                    content=generate_kernel_memory_dump(),
                ),
            ),
        ),
    )
