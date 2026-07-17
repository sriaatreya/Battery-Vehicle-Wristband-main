"""Pydantic models for the Wristband ERP."""
from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List, Any
from datetime import datetime, timezone
import uuid


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


class BaseDoc(BaseModel):
    model_config = ConfigDict(extra="ignore")


# ---------------- Auth ----------------
class LoginRequest(BaseModel):
    email: str
    password: str


class SendOtpRequest(BaseModel):
    mobile: str


class VerifyOtpRequest(BaseModel):
    mobile: str
    otp: str
    name: Optional[str] = None


# ---------------- Users (Staff) ----------------
class UserCreate(BaseModel):
    email: str
    password: str
    name: str
    role: str  # super_admin, admin, counter_operator, manager, driver, protocol_officer
    phone: Optional[str] = ""
    counter_id: Optional[str] = None
    shift_id: Optional[str] = None
    vehicle_id: Optional[str] = None
    active: bool = True
    permissions: Optional[List[str]] = None  # sidebar menu keys the user can access; None = role defaults


class UserUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    phone: Optional[str] = None
    counter_id: Optional[str] = None
    shift_id: Optional[str] = None
    vehicle_id: Optional[str] = None
    active: Optional[bool] = None
    password: Optional[str] = None
    permissions: Optional[List[str]] = None


# ---------------- Devotee ----------------
class DevoteeProfile(BaseModel):
    name: Optional[str] = None
    aadhaar_no: Optional[str] = None
    aadhaar_name: Optional[str] = None  # extracted via mock OCR
    aadhaar_front_url: Optional[str] = None
    aadhaar_back_url: Optional[str] = None
    photo_url: Optional[str] = None
    address: Optional[str] = None
    gender: Optional[str] = None
    age: Optional[int] = None


# ---------------- Counter / Slot / Vehicle / Route / Color / Fare / Shift / Quota ----------------
class Counter(BaseModel):
    name: str
    code: str
    type: str = "battery_vehicle"  # battery_vehicle | ropeway | vip | protocol
    active: bool = True


class JourneySlot(BaseModel):
    time: str  # e.g., "08:00 AM"
    capacity: int = 100
    active: bool = True


class Shift(BaseModel):
    name: str
    start_time: str
    end_time: str
    active: bool = True


class Vehicle(BaseModel):
    code: str
    capacity: int = 8
    driver_id: Optional[str] = None
    route_id: Optional[str] = None
    active: bool = True


class Route(BaseModel):
    name: str
    from_place: str
    to_place: str
    distance_km: float = 0


class WristbandColor(BaseModel):
    name: str
    hex: str
    journey_type: str  # up | down | up_down | protocol | vip | staff | emergency | custom
    description: Optional[str] = ""


class Fare(BaseModel):
    journey_type: str  # up | down | up_down | protocol | vip
    amount: float      # base price (before GST)
    gst_percent: float = 18.0
    from_place: Optional[str] = ""
    to_place: Optional[str] = ""
    label: Optional[str] = ""


class Quota(BaseModel):
    type: str  # daily | slot | counter | vip | protocol | special
    name: str
    journey_date: Optional[str] = None
    slot_id: Optional[str] = None
    counter_id: Optional[str] = None
    count: int = 0


# ---------------- Booking ----------------
class BookingCreate(BaseModel):
    devotee_id: Optional[str] = None
    devotee_name: Optional[str] = None
    devotee_mobile: Optional[str] = None
    journey_date: str
    slot_id: str
    journey_type: str  # up | down | up_down | protocol
    num_persons: int = 1
    payment_mode: str = "counter"  # online | counter | upi | card | cash
    source: str = "online"  # online | counter | spot | protocol
    counter_id: Optional[str] = None
    remarks: Optional[str] = ""
    # Group booking support
    is_group: bool = False
    group_leader_name: Optional[str] = None
    member_names: Optional[List[str]] = None  # if provided, len == num_persons


class SpotBookingCreate(BaseModel):
    devotee_name: str
    mobile: str
    aadhaar_no: Optional[str] = ""
    journey_date: str
    slot_id: str
    journey_type: str
    num_persons: int = 1
    payment_mode: str  # cash | upi | card
    amount_collected: float
    counter_id: str
    is_group: bool = False
    group_leader_name: Optional[str] = None
    member_names: Optional[List[str]] = None


class PaymentCollect(BaseModel):
    payment_mode: str  # cash | upi | card | online
    amount: float


# ---------------- Protocol / Reprint ----------------
class ProtocolRequest(BaseModel):
    devotee_name: str
    aadhaar_no: Optional[str] = ""
    mobile: str
    journey_date: str
    slot_id: Optional[str] = None
    reference: Optional[str] = ""
    remarks: Optional[str] = ""
    num_persons: int = 1
    journey_type: str = "protocol"  # protocol | vip


class ReprintRequest(BaseModel):
    booking_id: str
    reason: str


class ApprovalAction(BaseModel):
    action: str  # approve | reject
    remarks: Optional[str] = ""


# ---------------- Stock / Cash ----------------
class StockEntry(BaseModel):
    counter_id: str
    entry_date: str
    opening: int = 0
    issued: int = 0
    damaged: int = 0
    returned: int = 0
    transferred_from: Optional[str] = None
    transferred_to: Optional[str] = None


class CashCollection(BaseModel):
    counter_id: str
    shift_id: Optional[str] = None
    date: str
    cash: float = 0
    upi: float = 0
    card: float = 0
    online: float = 0
    expected_total: float = 0
    remarks: Optional[str] = ""


# ---------------- CMS ----------------
class CmsPage(BaseModel):
    slug: str  # homepage | terms | privacy | contact
    title: str
    content: str  # HTML/markdown
    meta: Optional[dict] = {}


class Announcement(BaseModel):
    title: str
    body: str
    active: bool = True


class NewsItem(BaseModel):
    title: str
    body: str
    image_url: Optional[str] = ""
    published: bool = True


class Faq(BaseModel):
    question: str
    answer: str
    order: int = 0


class Banner(BaseModel):
    image_url: str
    link: Optional[str] = ""
    caption: Optional[str] = ""
    active: bool = True


class GalleryItem(BaseModel):
    image_url: str
    caption: Optional[str] = ""


# ---------------- QR / Driver ----------------
class QrScanRequest(BaseModel):
    qr_data: str  # transaction id or JSON
    action: str = "boarding"  # boarding | exit
    vehicle_id: Optional[str] = None
    direction: Optional[str] = None  # up | down
